-- Rango autorizado del CAFC (Código de Autorización de Facturación por
-- Contingencia). Laravel lo recibía en el formulario pero no lo persistía.
ALTER TABLE "contingency" ADD COLUMN "quantity_init" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "contingency" ADD COLUMN "quantity_finish" INTEGER NOT NULL DEFAULT 1000;
ALTER TABLE "contingency" ALTER COLUMN "quantity_init" DROP DEFAULT;
ALTER TABLE "contingency" ALTER COLUMN "quantity_finish" DROP DEFAULT;
