import { describe, expect, it, vi, beforeEach } from 'vitest';
import { MailService } from './mail.service';

describe('MailService', () => {
  let service: MailService;

  beforeEach(() => {
    // Limpiar variables de entorno para pruebas en modo simulación
    delete process.env.SMTP_HOST;
    delete process.env.MAIL_HOST;
    delete process.env.SMTP_USER;
    delete process.env.MAIL_USERNAME;
    service = new MailService();
  });

  describe('sendInvoiceEmail', () => {
    it('retorna error si el email del destinatario es inválido o está vacío', async () => {
      const result = await service.sendInvoiceEmail({
        to: 'invalido',
        customerName: 'Juan Perez',
        invoiceNum: 101,
        total: 150.5,
        cuf: 'CUF123456789',
      });

      expect(result.sent).toBe(false);
      expect(result.error).toBe('Email inválido');
    });

    it('opera en modo simulación si no hay transporte SMTP configurado', async () => {
      const result = await service.sendInvoiceEmail({
        to: 'cliente@ejemplo.com',
        customerName: 'Juan Perez',
        invoiceNum: 101,
        total: 150.5,
        cuf: 'CUF123456789',
        pdfBuffer: Buffer.from('%PDF-1.4 test'),
        xmlContent: '<xml>factura</xml>',
      });

      expect(result.sent).toBe(true);
      expect(result.mock).toBe(true);
      expect(result.messageId).toContain('mock-');
    });

    it('envía el correo con adjuntos PDF y XML cuando el transporte está activo', async () => {
      const sendMailMock = vi.fn().mockResolvedValue({ messageId: 'msg-12345' });
      service.setTransporter({ sendMail: sendMailMock } as any);

      const result = await service.sendInvoiceEmail({
        to: 'cliente@ejemplo.com',
        customerName: 'Juan Perez',
        invoiceNum: 101,
        total: 250,
        cuf: 'CUF-ABC-123',
        companyName: 'Mi Empresa SRL',
        pdfBuffer: Buffer.from('%PDF-test'),
        xmlContent: '<facturaXml/>',
      });

      expect(result.sent).toBe(true);
      expect(result.messageId).toBe('msg-12345');
      expect(sendMailMock).toHaveBeenCalledTimes(1);

      const callArgs = sendMailMock.mock.calls[0][0];
      expect(callArgs.to).toBe('cliente@ejemplo.com');
      expect(callArgs.subject).toContain('Factura Electrónica N° 101');
      expect(callArgs.attachments).toHaveLength(2);
      expect(callArgs.attachments[0].filename).toBe('Factura-101.pdf');
      expect(callArgs.attachments[1].filename).toBe('Factura-101.xml');
    });

    it('captura errores al enviar correo sin lanzar excepción no controlada', async () => {
      const sendMailMock = vi.fn().mockRejectedValue(new Error('SMTP Connection timeout'));
      service.setTransporter({ sendMail: sendMailMock } as any);

      const result = await service.sendInvoiceEmail({
        to: 'cliente@ejemplo.com',
        customerName: 'Juan Perez',
        invoiceNum: 101,
        total: 100,
        cuf: 'CUF-123',
      });

      expect(result.sent).toBe(false);
      expect(result.error).toBe('SMTP Connection timeout');
    });
  });

  describe('sendCancellationEmail', () => {
    it('retorna error si el destinatario es inválido', async () => {
      const result = await service.sendCancellationEmail({
        to: 'invalido',
        customerName: 'Juan Perez',
        invoiceNum: 101,
        total: 100,
        cuf: 'CUF-123',
        reasonDescription: 'DATOS DE EMISIÓN INCORRECTOS',
      });

      expect(result.sent).toBe(false);
      expect(result.error).toBe('Email inválido');
    });

    it('envía notificación de anulación correctamente', async () => {
      const sendMailMock = vi.fn().mockResolvedValue({ messageId: 'msg-cancel-999' });
      service.setTransporter({ sendMail: sendMailMock } as any);

      const result = await service.sendCancellationEmail({
        to: 'cliente@ejemplo.com',
        customerName: 'Juan Perez',
        invoiceNum: 101,
        total: 100,
        cuf: 'CUF-123',
        reasonDescription: 'DATOS DE EMISIÓN INCORRECTOS',
        companyName: 'Mi Empresa SRL',
      });

      expect(result.sent).toBe(true);
      expect(result.messageId).toBe('msg-cancel-999');
      expect(sendMailMock).toHaveBeenCalledTimes(1);

      const callArgs = sendMailMock.mock.calls[0][0];
      expect(callArgs.to).toBe('cliente@ejemplo.com');
      expect(callArgs.subject).toContain('ANULADA');
      expect(callArgs.html).toContain('DATOS DE EMISIÓN INCORRECTOS');
    });
  });
});
