import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

export interface SendInvoiceEmailParams {
  to: string;
  customerName: string;
  invoiceNum: number | string;
  total: number | string;
  cuf: string;
  companyName?: string;
  pdfBuffer?: Buffer;
  xmlContent?: string | Buffer;
  xmlFilename?: string;
  pdfFilename?: string;
}

export interface SendCancellationEmailParams {
  to: string;
  customerName: string;
  invoiceNum: number | string;
  total: number | string;
  cuf: string;
  reasonDescription: string;
  companyName?: string;
}

export interface SendMailResult {
  sent: boolean;
  messageId?: string;
  mock?: boolean;
  error?: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;

  constructor() {
    this.initTransporter();
  }

  private initTransporter(): void {
    const host = process.env.SMTP_HOST || process.env.MAIL_HOST;
    const port = Number(process.env.SMTP_PORT || process.env.MAIL_PORT || 587);
    const user = process.env.SMTP_USER || process.env.MAIL_USERNAME;
    const pass = process.env.SMTP_PASS || process.env.MAIL_PASSWORD;
    const secure =
      process.env.SMTP_SECURE === 'true' ||
      process.env.MAIL_ENCRYPTION === 'ssl' ||
      port === 465;

    if (host && user) {
      try {
        this.transporter = nodemailer.createTransport({
          host,
          port,
          secure,
          auth: { user, pass },
          tls: {
            rejectUnauthorized: false,
          },
        });
        this.logger.log(`SMTP inicializado: ${host}:${port} (${user})`);
      } catch (err: any) {
        this.logger.error(`Error al inicializar transporte SMTP: ${err.message}`);
        this.transporter = null;
      }
    } else {
      this.logger.log('SMTP no configurado (SMTP_HOST/MAIL_HOST o credenciales ausentes). Los correos se registrarán en modo simulación.');
    }
  }

  /** Permite inyectar o sustituir un transporte (p. ej. en pruebas unitarias) */
  setTransporter(transporter: Transporter | null): void {
    this.transporter = transporter;
  }

  /**
   * Resuelve y normaliza el remitente en formato `{ name, address }`
   * para evitar rechazos de retransmisión (550 5.7.1 relay not allowed).
   */
  private resolveFrom(companyName: string): { name: string; address: string } {
    const defaultUser = (process.env.SMTP_USER || process.env.MAIL_USERNAME || '').trim();
    const rawFrom = (process.env.MAIL_FROM || process.env.SMTP_FROM || '').trim();

    if (rawFrom) {
      const cleaned = rawFrom.replace(/\\"/g, '"').replace(/^"/, '').replace(/"$/, '').trim();
      const match = cleaned.match(/^(?:["']?([^"'<]+)["']?\s*)?<([^>]+)>$/);
      if (match) {
        const name = (match[1] || companyName).trim();
        const address = match[2].trim();
        return { name, address };
      }
      if (cleaned.includes('@')) {
        return { name: companyName, address: cleaned };
      }
    }

    if (defaultUser) {
      return {
        name: companyName,
        address: defaultUser,
      };
    }

    return {
      name: companyName,
      address: 'no-reply@facturacion.bo',
    };
  }

  /**
   * Envía la factura emitida en formato PDF y XML firmado por correo al cliente.
   * Port de `SiatFacturacionController::sendEMail` (Laravel).
   */
  async sendInvoiceEmail(params: SendInvoiceEmailParams): Promise<SendMailResult> {
    const {
      to,
      customerName,
      invoiceNum,
      total,
      cuf,
      companyName = 'Sistema de Facturación',
      pdfBuffer,
      xmlContent,
    } = params;

    if (!to || !to.includes('@')) {
      this.logger.warn(`Destinatario no válido: "${to}", se omite el envío.`);
      return { sent: false, error: 'Email inválido' };
    }

    const fromObj = this.resolveFrom(companyName);
    const envelopeUser = (process.env.SMTP_USER || process.env.MAIL_USERNAME || fromObj.address).trim();
    const subject = `Factura Electrónica N° ${invoiceNum} - ${companyName}`;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px; color: #1e293b;">
        <div style="border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 16px;">
          <h2 style="color: #1e3a8a; margin: 0;">Factura Electrónica</h2>
          <span style="font-size: 13px; color: #64748b;">${companyName}</span>
        </div>

        <p>Estimado(a) <strong>${customerName}</strong>,</p>
        <p>Agradecemos su preferencia. Adjunto a este mensaje encontrará su <strong>Factura Electrónica</strong> emitida conforme a la normativa del Servicio de Impuestos Nacionales (SIAT).</p>

        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 16px; margin: 20px 0;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 6px 0; color: #64748b; font-size: 14px;">N° Factura:</td>
              <td style="padding: 6px 0; font-weight: bold; font-size: 14px; text-align: right;">${invoiceNum}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b; font-size: 14px;">Total Facturado:</td>
              <td style="padding: 6px 0; font-weight: bold; font-size: 16px; color: #047857; text-align: right;">Bs ${Number(total).toFixed(2)}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b; font-size: 12px; vertical-align: top;">CUF:</td>
              <td style="padding: 6px 0; font-family: monospace; font-size: 11px; word-break: break-all; text-align: right; color: #334155;">${cuf}</td>
            </tr>
          </table>
        </div>

        <p style="font-size: 13px; color: #475569;">
          Documentos tributarios adjuntos:
          <ul style="font-size: 13px; color: #475569; padding-left: 20px;">
            <li><strong>Factura-${invoiceNum}.pdf</strong> (Representación Gráfica Oficial)</li>
            <li><strong>Factura-${invoiceNum}.xml</strong> (Documento Digital con Firma Electrónica)</li>
          </ul>
        </p>

        <p style="font-size: 12px; color: #94a3b8; margin-top: 24px; border-top: 1px solid #e2e8f0; padding-top: 12px; line-height: 1.4;">
          Documento fiscal válido para Crédito Fiscal. Puede verificar su autenticidad escaneando el código QR impreso en el PDF o ingresando al portal web oficial del SIAT.
        </p>
      </div>
    `;

    const attachments: Array<{ filename: string; content: Buffer | string }> = [];
    if (pdfBuffer) {
      attachments.push({
        filename: params.pdfFilename || `Factura-${invoiceNum}.pdf`,
        content: pdfBuffer,
      });
    }
    if (xmlContent) {
      attachments.push({
        filename: params.xmlFilename || `Factura-${invoiceNum}.xml`,
        content: xmlContent,
      });
    }

    if (!this.transporter) {
      this.logger.log(
        `[EMAIL SIMULADO] Destino: ${to} | Asunto: "${subject}" | Adjuntos: ${attachments.length} archivo(s)`,
      );
      return { sent: true, mock: true, messageId: `mock-${Date.now()}` };
    }

    try {
      const info = await this.transporter.sendMail({
        from: fromObj,
        envelope: envelopeUser ? { from: envelopeUser, to: [to] } : undefined,
        to,
        subject,
        html,
        attachments,
      });
      this.logger.log(`Factura N° ${invoiceNum} enviada a ${to} (ID: ${info.messageId})`);
      return { sent: true, messageId: info.messageId };
    } catch (err: any) {
      this.logger.error(`Error enviando factura por email a ${to}: ${err.message}`, err.stack);
      return { sent: false, error: err.message };
    }
  }

  /**
   * Envía notificación de factura anulada al cliente.
   * Port de `MethodSiatTrait::sendEMailCancellation` (Laravel).
   */
  async sendCancellationEmail(params: SendCancellationEmailParams): Promise<SendMailResult> {
    const {
      to,
      customerName,
      invoiceNum,
      total,
      cuf,
      reasonDescription,
      companyName = 'Sistema de Facturación',
    } = params;

    if (!to || !to.includes('@')) {
      return { sent: false, error: 'Email inválido' };
    }

    const fromObj = this.resolveFrom(companyName);
    const envelopeUser = (process.env.SMTP_USER || process.env.MAIL_USERNAME || fromObj.address).trim();
    const subject = `Factura N° ${invoiceNum} ANULADA - ${companyName}`;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #fecaca; border-radius: 8px; color: #1e293b;">
        <div style="border-bottom: 2px solid #ef4444; padding-bottom: 12px; margin-bottom: 16px;">
          <h2 style="color: #b91c1c; margin: 0;">Aviso de Factura Anulada</h2>
          <span style="font-size: 13px; color: #64748b;">${companyName}</span>
        </div>

        <p>Estimado(a) <strong>${customerName}</strong>,</p>
        <p>Le notificamos que la siguiente factura ha sido <strong>ANULADA</strong> ante el Servicio de Impuestos Nacionales (SIAT):</p>

        <div style="background-color: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 16px; margin: 20px 0;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 6px 0; color: #64748b; font-size: 14px;">N° Factura:</td>
              <td style="padding: 6px 0; font-weight: bold; font-size: 14px; text-align: right;">${invoiceNum}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b; font-size: 14px;">Total:</td>
              <td style="padding: 6px 0; font-weight: bold; font-size: 14px; text-align: right;">Bs ${Number(total).toFixed(2)}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b; font-size: 14px;">Motivo Anulación:</td>
              <td style="padding: 6px 0; font-weight: bold; font-size: 14px; color: #b91c1c; text-align: right;">${reasonDescription}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b; font-size: 12px; vertical-align: top;">CUF:</td>
              <td style="padding: 6px 0; font-family: monospace; font-size: 11px; word-break: break-all; text-align: right;">${cuf}</td>
            </tr>
          </table>
        </div>

        <p style="font-size: 12px; color: #94a3b8; margin-top: 24px; border-top: 1px solid #e2e8f0; padding-top: 12px;">
          Este documento ya no es válido para crédito fiscal.
        </p>
      </div>
    `;

    if (!this.transporter) {
      this.logger.log(`[EMAIL SIMULADO] Aviso de anulación a: ${to} | Factura: #${invoiceNum}`);
      return { sent: true, mock: true, messageId: `mock-cancel-${Date.now()}` };
    }

    try {
      const info = await this.transporter.sendMail({
        from: fromObj,
        envelope: envelopeUser ? { from: envelopeUser, to: [to] } : undefined,
        to,
        subject,
        html,
      });
      return { sent: true, messageId: info.messageId };
    } catch (err: any) {
      this.logger.error(`Error enviando notificación de anulación a ${to}: ${err.message}`);
      return { sent: false, error: err.message };
    }
  }
}
