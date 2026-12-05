-- CreateTable
CREATE TABLE "company" (
    "id" SERIAL NOT NULL,
    "nit" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "name_company" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "environment_code" INTEGER NOT NULL,
    "modality_code" INTEGER NOT NULL,
    "system_code" TEXT NOT NULL,
    "archive_private_key" TEXT,
    "archive_public_key" TEXT,
    "email_siat" TEXT,
    "name_image" TEXT,
    "state" INTEGER NOT NULL DEFAULT 1,
    "type_print" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "token" (
    "id" SERIAL NOT NULL,
    "start_date" TIMESTAMPTZ(3),
    "end_date" TIMESTAMPTZ(3),
    "value" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 2,
    "state" INTEGER NOT NULL DEFAULT 1,
    "company_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "token_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branch_office" (
    "id" SERIAL NOT NULL,
    "nit" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tradename" TEXT NOT NULL,
    "code" INTEGER NOT NULL,
    "address" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "city_taxes" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT NOT NULL,
    "web" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "company_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "branch_office_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "point_sale_type" (
    "id" SERIAL NOT NULL,
    "classifier_code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "point_sale_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "point_sale" (
    "id" SERIAL NOT NULL,
    "point_sale_code" INTEGER NOT NULL,
    "point_sale_name" TEXT NOT NULL,
    "description" TEXT,
    "point_sale_type_name" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "point_sale_type_id" INTEGER,
    "branch_office_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "point_sale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sector_document" (
    "id" SERIAL NOT NULL,
    "classifier_code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "sector_document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity" (
    "id" SERIAL NOT NULL,
    "description" TEXT NOT NULL,
    "caeb_code" TEXT NOT NULL,
    "activity_type" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sector_document_activity" (
    "id" SERIAL NOT NULL,
    "activity_code" TEXT NOT NULL,
    "sector_document_code" TEXT NOT NULL,
    "sector_document_type" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "activity_id" INTEGER NOT NULL,
    "sector_document_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "sector_document_activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "legend" (
    "id" SERIAL NOT NULL,
    "activity_code" TEXT NOT NULL,
    "legend_description" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "activity_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "legend_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "identity_document_type" (
    "id" SERIAL NOT NULL,
    "classifier_code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "identity_document_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unit_measure" (
    "id" SERIAL NOT NULL,
    "classifier_code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "unit_measure_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_method_type" (
    "id" SERIAL NOT NULL,
    "classifier_code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "payment_method_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "currency" (
    "id" SERIAL NOT NULL,
    "classifier_code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "currency_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reason_cancellation" (
    "id" SERIAL NOT NULL,
    "classifier_code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "reason_cancellation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "type_invoice_document" (
    "id" SERIAL NOT NULL,
    "classifier_code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "type_invoice_document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products_services" (
    "id" SERIAL NOT NULL,
    "activity_code" TEXT NOT NULL,
    "product_code" TEXT NOT NULL,
    "product_description" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "activity_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "products_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "city" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "city_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer" (
    "id" SERIAL NOT NULL,
    "code" INTEGER NOT NULL,
    "nit" TEXT NOT NULL,
    "invoice_name" TEXT NOT NULL,
    "ci" TEXT,
    "name" TEXT,
    "complement" TEXT,
    "identity_document_type_code" TEXT,
    "phone1" TEXT,
    "phone2" TEXT,
    "address" TEXT,
    "email" TEXT,
    "birthday" TIMESTAMPTZ(3),
    "identity_document_type_id" INTEGER,
    "city_id" INTEGER NOT NULL,
    "synchronized" INTEGER NOT NULL DEFAULT 0,
    "state" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "group" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "group_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_type" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "product_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_model" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "product_model_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "tradename" TEXT NOT NULL,
    "generic_name" TEXT NOT NULL,
    "dimension" TEXT NOT NULL,
    "cost_price" DECIMAL(65,30) NOT NULL,
    "selling_price" DECIMAL(65,30) NOT NULL,
    "wholesale_selling_price" DECIMAL(65,30) NOT NULL,
    "percentage_aliquot" DECIMAL(65,30),
    "specific_aliquot" DECIMAL(65,30),
    "quantity_ice" DECIMAL(65,30),
    "value_ice" DECIMAL(65,30) NOT NULL DEFAULT 1,
    "brand_ice" INTEGER NOT NULL DEFAULT 2,
    "minimum_stock" INTEGER NOT NULL,
    "is_stock_controlled" BOOLEAN NOT NULL DEFAULT false,
    "state" INTEGER NOT NULL DEFAULT 1,
    "group_id" INTEGER NOT NULL,
    "product_model_id" INTEGER NOT NULL,
    "unit_measure_id" INTEGER NOT NULL,
    "product_type_id" INTEGER NOT NULL,
    "activity_id" INTEGER NOT NULL,
    "products_services_id" INTEGER NOT NULL,
    "setting_table_id" INTEGER NOT NULL DEFAULT 1,
    "user_id" INTEGER NOT NULL,
    "branch_office_id" INTEGER NOT NULL,
    "registration_date" TIMESTAMPTZ(3) NOT NULL,
    "modification_date" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale" (
    "id" SERIAL NOT NULL,
    "sale_num" INTEGER NOT NULL,
    "sale_type" TEXT NOT NULL,
    "sale_date" TIMESTAMPTZ(3) NOT NULL,
    "subtotal" DECIMAL(65,30) NOT NULL,
    "discount" DECIMAL(65,30) NOT NULL,
    "total" DECIMAL(65,30) NOT NULL,
    "synchronized" INTEGER NOT NULL DEFAULT 0,
    "state" INTEGER NOT NULL DEFAULT 1,
    "customer_id" INTEGER NOT NULL,
    "branch_office_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_detail" (
    "id" SERIAL NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DECIMAL(65,30) NOT NULL,
    "cost_price" DECIMAL(65,30) NOT NULL,
    "selling_price" DECIMAL(65,30) NOT NULL,
    "subtotal" DECIMAL(65,30) NOT NULL,
    "discount" DECIMAL(65,30) NOT NULL,
    "total" DECIMAL(65,30),
    "activity_code" TEXT NOT NULL,
    "product_code_sin" TEXT NOT NULL,
    "product_code" TEXT NOT NULL,
    "unit_measure_classifier_code" TEXT NOT NULL,
    "serial_number" TEXT,
    "imei_number" TEXT,
    "state" INTEGER NOT NULL DEFAULT 1,
    "sale_id" INTEGER NOT NULL,
    "product_id" INTEGER NOT NULL,
    "products_services_id" INTEGER NOT NULL,
    "unit_measure_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "sale_detail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warehouse" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "address" TEXT,
    "description" TEXT,
    "state" INTEGER NOT NULL DEFAULT 1,
    "branch_office_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "warehouse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory" (
    "id" SERIAL NOT NULL,
    "quantity" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "available_quantity" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "unit_cost" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "state" INTEGER NOT NULL DEFAULT 1,
    "product_id" INTEGER NOT NULL,
    "warehouse_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "inventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_entry" (
    "id" SERIAL NOT NULL,
    "entry_type" TEXT NOT NULL,
    "reference" TEXT,
    "total" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "state" INTEGER NOT NULL DEFAULT 1,
    "warehouse_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "inventory_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_entry_detail" (
    "id" SERIAL NOT NULL,
    "quantity" DECIMAL(65,30) NOT NULL,
    "cost_price" DECIMAL(65,30) NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "entry_id" INTEGER NOT NULL,
    "product_id" INTEGER NOT NULL,
    "unit_measure_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "inventory_entry_detail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_exit" (
    "id" SERIAL NOT NULL,
    "exit_type" TEXT NOT NULL,
    "reference" TEXT,
    "total" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "state" INTEGER NOT NULL DEFAULT 1,
    "warehouse_id" INTEGER NOT NULL,
    "sale_id" INTEGER,
    "user_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "inventory_exit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_exit_detail" (
    "id" SERIAL NOT NULL,
    "quantity" DECIMAL(65,30) NOT NULL,
    "cost_price" DECIMAL(65,30) NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "exit_id" INTEGER NOT NULL,
    "product_id" INTEGER NOT NULL,
    "unit_measure_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "inventory_exit_detail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_movement" (
    "id" SERIAL NOT NULL,
    "movement_type" TEXT NOT NULL,
    "quantity" DECIMAL(65,30) NOT NULL,
    "unit_cost" DECIMAL(65,30) NOT NULL,
    "stock_after" DECIMAL(65,30) NOT NULL,
    "reference_type" TEXT,
    "reference_id" INTEGER,
    "state" INTEGER NOT NULL DEFAULT 1,
    "product_id" INTEGER NOT NULL,
    "warehouse_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "inventory_movement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice" (
    "id" SERIAL NOT NULL,
    "invoice_num" INTEGER NOT NULL,
    "invoice_num_format" TEXT,
    "invoice_date" TIMESTAMPTZ(3) NOT NULL,
    "invoice_date_format" TIMESTAMPTZ(3),
    "activity_num" TEXT NOT NULL,
    "code_customer" TEXT NOT NULL,
    "nit_customer" TEXT NOT NULL,
    "customer_name" TEXT NOT NULL,
    "customer_complement" TEXT,
    "identity_document_type_code" TEXT NOT NULL,
    "type_invoice_document_code" TEXT NOT NULL,
    "reason_cancellation_code" TEXT,
    "sector_document_code" TEXT,
    "payment_method_type_code" TEXT,
    "branch_office_code" TEXT,
    "point_sale_code" TEXT,
    "currency_code" TEXT,
    "reason_event_code" TEXT,
    "change_type" DECIMAL(65,30) NOT NULL,
    "amount_not_subject_iva" DECIMAL(65,30) NOT NULL,
    "exempt_operation" DECIMAL(65,30) NOT NULL,
    "cero_rate_sale" DECIMAL(65,30) NOT NULL,
    "subtotal" DECIMAL(65,30) NOT NULL,
    "discount" DECIMAL(65,30) NOT NULL,
    "total" DECIMAL(65,30) NOT NULL,
    "gift_card_amount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "total_to_pay" DECIMAL(65,30) NOT NULL,
    "tax_credit_base_amount" DECIMAL(65,30) NOT NULL,
    "iva" DECIMAL(65,30) NOT NULL,
    "control_code" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "legend_description" TEXT NOT NULL,
    "card_number" TEXT,
    "reception_code" TEXT,
    "emission_type" INTEGER NOT NULL DEFAULT 2,
    "synchronized_siat" INTEGER NOT NULL DEFAULT 2,
    "exception_code" INTEGER NOT NULL DEFAULT 0,
    "contingency" INTEGER,
    "cuis" TEXT,
    "cufd" TEXT,
    "cuf" TEXT,
    "cafc" TEXT,
    "transaction" BOOLEAN,
    "url_xml" TEXT,
    "state" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "customer_id" INTEGER NOT NULL,
    "activity_id" INTEGER NOT NULL,
    "identity_document_type_id" INTEGER NOT NULL,
    "type_invoice_document_id" INTEGER NOT NULL,
    "branch_office_id" INTEGER NOT NULL,
    "point_sale_id" INTEGER NOT NULL,
    "sector_document_id" INTEGER,
    "payment_method_type_id" INTEGER,
    "currency_id" INTEGER,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_detail" (
    "id" SERIAL NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DECIMAL(65,30) NOT NULL,
    "cost_price" DECIMAL(65,30) NOT NULL,
    "selling_price" DECIMAL(65,30) NOT NULL,
    "subtotal" DECIMAL(65,30) NOT NULL,
    "discount" DECIMAL(65,30) NOT NULL,
    "total" DECIMAL(65,30),
    "activity_code" TEXT NOT NULL,
    "product_code_sin" TEXT NOT NULL,
    "product_code" TEXT NOT NULL,
    "unit_measure_classifier_code" TEXT NOT NULL,
    "serial_number" TEXT,
    "imei_number" TEXT,
    "state" INTEGER NOT NULL DEFAULT 1,
    "invoice_id" INTEGER NOT NULL,
    "product_id" INTEGER NOT NULL,
    "products_services_id" INTEGER NOT NULL,
    "unit_measure_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "invoice_detail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_sale" (
    "id" SERIAL NOT NULL,
    "invoice_id" INTEGER NOT NULL,
    "sale_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "invoice_sale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cuis" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "start_date" TIMESTAMPTZ(3) NOT NULL,
    "effective_date" TIMESTAMPTZ(3) NOT NULL,
    "transaction" BOOLEAN NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "point_sale_id" INTEGER NOT NULL,
    "branch_office_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "cuis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cufd" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "control_code" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "start_date" TIMESTAMPTZ(3) NOT NULL,
    "effective_date" TIMESTAMPTZ(3) NOT NULL,
    "effective_date2" TIMESTAMPTZ(3) NOT NULL,
    "effective_date3" TIMESTAMPTZ(3) NOT NULL,
    "transaction" BOOLEAN NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "state2" INTEGER NOT NULL DEFAULT 1,
    "state3" INTEGER NOT NULL DEFAULT 1,
    "cuis_id" INTEGER NOT NULL,
    "point_sale_id" INTEGER NOT NULL,
    "branch_office_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "cufd_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permission" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "module" TEXT,
    "action" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3),

    CONSTRAINT "permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_role" (
    "userId" INTEGER NOT NULL,
    "roleId" INTEGER NOT NULL,

    CONSTRAINT "user_role_pkey" PRIMARY KEY ("userId","roleId")
);

-- CreateTable
CREATE TABLE "role_permission" (
    "roleId" INTEGER NOT NULL,
    "permissionId" INTEGER NOT NULL,

    CONSTRAINT "role_permission_pkey" PRIMARY KEY ("roleId","permissionId")
);

-- CreateTable
CREATE TABLE "user_permission" (
    "userId" INTEGER NOT NULL,
    "permissionId" INTEGER NOT NULL,

    CONSTRAINT "user_permission_pkey" PRIMARY KEY ("userId","permissionId")
);

-- CreateTable
CREATE TABLE "reason_event" (
    "id" SERIAL NOT NULL,
    "classifier_code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "reason_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "significant_event" (
    "id" SERIAL NOT NULL,
    "number" TEXT NOT NULL,
    "code" TEXT,
    "start_date" TIMESTAMPTZ(3) NOT NULL,
    "end_date" TIMESTAMPTZ(3),
    "transaction" BOOLEAN,
    "transaction_receipt" TEXT,
    "transaction_validation" TEXT,
    "cufd_event" TEXT,
    "cufd" TEXT,
    "reason_event_code" TEXT,
    "state" INTEGER NOT NULL DEFAULT 1,
    "branch_office_code" TEXT,
    "point_sale_code" TEXT,
    "reason_event_id" INTEGER NOT NULL,
    "cufd_event_id" INTEGER,
    "branch_office_id" INTEGER NOT NULL,
    "point_sale_id" INTEGER NOT NULL,
    "sector_document_id" INTEGER,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "significant_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "significant_event_invoice" (
    "id" SERIAL NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "synchronized_siat" INTEGER NOT NULL DEFAULT 2,
    "significant_event_id" INTEGER NOT NULL,
    "invoice_id" INTEGER NOT NULL,

    CONSTRAINT "significant_event_invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "receipt_package_invoice" (
    "id" SERIAL NOT NULL,
    "number" INTEGER NOT NULL,
    "description_code" TEXT,
    "state_code" TEXT,
    "reception_code" TEXT,
    "transaction" BOOLEAN NOT NULL,
    "amount" INTEGER,
    "state" INTEGER NOT NULL DEFAULT 1,
    "significant_event_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "receipt_package_invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "validation_invoice_package_reception" (
    "id" SERIAL NOT NULL,
    "description_code" TEXT,
    "state_code" TEXT,
    "reception_code" TEXT,
    "transaction" BOOLEAN NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "significant_event_id" INTEGER NOT NULL,
    "receipt_package_invoice_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "validation_invoice_package_reception_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "change_type" (
    "id" SERIAL NOT NULL,
    "classifier_code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "change_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contingency" (
    "id" SERIAL NOT NULL,
    "number" INTEGER NOT NULL,
    "cafc" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "effective_date" TIMESTAMPTZ(3) NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "activity_id" INTEGER NOT NULL,
    "sector_document_id" INTEGER NOT NULL,
    "branch_office_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "contingency_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "significant_event_contingency" (
    "id" SERIAL NOT NULL,
    "significant_event_id" INTEGER NOT NULL,
    "contingency_id" INTEGER NOT NULL,

    CONSTRAINT "significant_event_contingency_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "numbering_sequence" (
    "id" SERIAL NOT NULL,
    "counter_type" TEXT NOT NULL,
    "branch_office_id" INTEGER NOT NULL,
    "point_sale_id" INTEGER,
    "current" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "numbering_sequence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sale_branch_office_id_idx" ON "sale"("branch_office_id");

-- CreateIndex
CREATE UNIQUE INDEX "sale_branch_office_id_sale_num_key" ON "sale"("branch_office_id", "sale_num");

-- CreateIndex
CREATE INDEX "warehouse_branch_office_id_idx" ON "warehouse"("branch_office_id");

-- CreateIndex
CREATE INDEX "inventory_warehouse_id_idx" ON "inventory"("warehouse_id");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_product_id_warehouse_id_key" ON "inventory"("product_id", "warehouse_id");

-- CreateIndex
CREATE INDEX "inventory_entry_warehouse_id_idx" ON "inventory_entry"("warehouse_id");

-- CreateIndex
CREATE INDEX "inventory_entry_entry_type_idx" ON "inventory_entry"("entry_type");

-- CreateIndex
CREATE INDEX "inventory_entry_detail_entry_id_idx" ON "inventory_entry_detail"("entry_id");

-- CreateIndex
CREATE INDEX "inventory_entry_detail_product_id_idx" ON "inventory_entry_detail"("product_id");

-- CreateIndex
CREATE INDEX "inventory_exit_warehouse_id_idx" ON "inventory_exit"("warehouse_id");

-- CreateIndex
CREATE INDEX "inventory_exit_exit_type_idx" ON "inventory_exit"("exit_type");

-- CreateIndex
CREATE INDEX "inventory_exit_sale_id_idx" ON "inventory_exit"("sale_id");

-- CreateIndex
CREATE INDEX "inventory_exit_detail_exit_id_idx" ON "inventory_exit_detail"("exit_id");

-- CreateIndex
CREATE INDEX "inventory_exit_detail_product_id_idx" ON "inventory_exit_detail"("product_id");

-- CreateIndex
CREATE INDEX "inventory_movement_product_id_idx" ON "inventory_movement"("product_id");

-- CreateIndex
CREATE INDEX "inventory_movement_warehouse_id_idx" ON "inventory_movement"("warehouse_id");

-- CreateIndex
CREATE INDEX "inventory_movement_movement_type_idx" ON "inventory_movement"("movement_type");

-- CreateIndex
CREATE INDEX "inventory_movement_reference_type_reference_id_idx" ON "inventory_movement"("reference_type", "reference_id");

-- CreateIndex
CREATE INDEX "invoice_branch_office_id_point_sale_id_idx" ON "invoice"("branch_office_id", "point_sale_id");

-- CreateIndex
CREATE UNIQUE INDEX "invoice_branch_office_id_point_sale_id_invoice_num_key" ON "invoice"("branch_office_id", "point_sale_id", "invoice_num");

-- CreateIndex
CREATE UNIQUE INDEX "user_username_key" ON "user"("username");

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "role_name_key" ON "role"("name");

-- CreateIndex
CREATE UNIQUE INDEX "permission_name_key" ON "permission"("name");

-- CreateIndex
CREATE INDEX "user_role_roleId_idx" ON "user_role"("roleId");

-- CreateIndex
CREATE INDEX "role_permission_permissionId_idx" ON "role_permission"("permissionId");

-- CreateIndex
CREATE INDEX "user_permission_permissionId_idx" ON "user_permission"("permissionId");

-- CreateIndex
CREATE UNIQUE INDEX "reason_event_classifier_code_key" ON "reason_event"("classifier_code");

-- CreateIndex
CREATE UNIQUE INDEX "significant_event_invoice_significant_event_id_invoice_id_key" ON "significant_event_invoice"("significant_event_id", "invoice_id");

-- CreateIndex
CREATE UNIQUE INDEX "change_type_classifier_code_key" ON "change_type"("classifier_code");

-- CreateIndex
CREATE INDEX "numbering_sequence_branch_office_id_point_sale_id_idx" ON "numbering_sequence"("branch_office_id", "point_sale_id");

-- CreateIndex
CREATE UNIQUE INDEX "numbering_sequence_counter_type_branch_office_id_point_sale_key" ON "numbering_sequence"("counter_type", "branch_office_id", "point_sale_id");

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_office" ADD CONSTRAINT "branch_office_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "point_sale" ADD CONSTRAINT "point_sale_point_sale_type_id_fkey" FOREIGN KEY ("point_sale_type_id") REFERENCES "point_sale_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "point_sale" ADD CONSTRAINT "point_sale_branch_office_id_fkey" FOREIGN KEY ("branch_office_id") REFERENCES "branch_office"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sector_document_activity" ADD CONSTRAINT "sector_document_activity_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sector_document_activity" ADD CONSTRAINT "sector_document_activity_sector_document_id_fkey" FOREIGN KEY ("sector_document_id") REFERENCES "sector_document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "legend" ADD CONSTRAINT "legend_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products_services" ADD CONSTRAINT "products_services_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer" ADD CONSTRAINT "customer_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "city"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_unit_measure_id_fkey" FOREIGN KEY ("unit_measure_id") REFERENCES "unit_measure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_products_services_id_fkey" FOREIGN KEY ("products_services_id") REFERENCES "products_services"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_product_type_id_fkey" FOREIGN KEY ("product_type_id") REFERENCES "product_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_product_model_id_fkey" FOREIGN KEY ("product_model_id") REFERENCES "product_model"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale" ADD CONSTRAINT "sale_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale" ADD CONSTRAINT "sale_branch_office_id_fkey" FOREIGN KEY ("branch_office_id") REFERENCES "branch_office"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale" ADD CONSTRAINT "sale_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_detail" ADD CONSTRAINT "sale_detail_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warehouse" ADD CONSTRAINT "warehouse_branch_office_id_fkey" FOREIGN KEY ("branch_office_id") REFERENCES "branch_office"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_entry" ADD CONSTRAINT "inventory_entry_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_entry" ADD CONSTRAINT "inventory_entry_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_entry_detail" ADD CONSTRAINT "inventory_entry_detail_entry_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "inventory_entry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_entry_detail" ADD CONSTRAINT "inventory_entry_detail_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_entry_detail" ADD CONSTRAINT "inventory_entry_detail_unit_measure_id_fkey" FOREIGN KEY ("unit_measure_id") REFERENCES "unit_measure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_exit" ADD CONSTRAINT "inventory_exit_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_exit" ADD CONSTRAINT "inventory_exit_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sale"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_exit" ADD CONSTRAINT "inventory_exit_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_exit_detail" ADD CONSTRAINT "inventory_exit_detail_exit_id_fkey" FOREIGN KEY ("exit_id") REFERENCES "inventory_exit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_exit_detail" ADD CONSTRAINT "inventory_exit_detail_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_exit_detail" ADD CONSTRAINT "inventory_exit_detail_unit_measure_id_fkey" FOREIGN KEY ("unit_measure_id") REFERENCES "unit_measure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movement" ADD CONSTRAINT "inventory_movement_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movement" ADD CONSTRAINT "inventory_movement_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movement" ADD CONSTRAINT "inventory_movement_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_branch_office_id_fkey" FOREIGN KEY ("branch_office_id") REFERENCES "branch_office"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_point_sale_id_fkey" FOREIGN KEY ("point_sale_id") REFERENCES "point_sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_sector_document_id_fkey" FOREIGN KEY ("sector_document_id") REFERENCES "sector_document"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_detail" ADD CONSTRAINT "invoice_detail_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_sale" ADD CONSTRAINT "invoice_sale_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_sale" ADD CONSTRAINT "invoice_sale_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuis" ADD CONSTRAINT "cuis_point_sale_id_fkey" FOREIGN KEY ("point_sale_id") REFERENCES "point_sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuis" ADD CONSTRAINT "cuis_branch_office_id_fkey" FOREIGN KEY ("branch_office_id") REFERENCES "branch_office"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cufd" ADD CONSTRAINT "cufd_cuis_id_fkey" FOREIGN KEY ("cuis_id") REFERENCES "cuis"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cufd" ADD CONSTRAINT "cufd_point_sale_id_fkey" FOREIGN KEY ("point_sale_id") REFERENCES "point_sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cufd" ADD CONSTRAINT "cufd_branch_office_id_fkey" FOREIGN KEY ("branch_office_id") REFERENCES "branch_office"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permission" ADD CONSTRAINT "role_permission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permission" ADD CONSTRAINT "role_permission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permission" ADD CONSTRAINT "user_permission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permission" ADD CONSTRAINT "user_permission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "significant_event" ADD CONSTRAINT "significant_event_reason_event_id_fkey" FOREIGN KEY ("reason_event_id") REFERENCES "reason_event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "significant_event_invoice" ADD CONSTRAINT "significant_event_invoice_significant_event_id_fkey" FOREIGN KEY ("significant_event_id") REFERENCES "significant_event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "significant_event_invoice" ADD CONSTRAINT "significant_event_invoice_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "receipt_package_invoice" ADD CONSTRAINT "receipt_package_invoice_significant_event_id_fkey" FOREIGN KEY ("significant_event_id") REFERENCES "significant_event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "validation_invoice_package_reception" ADD CONSTRAINT "validation_invoice_package_reception_significant_event_id_fkey" FOREIGN KEY ("significant_event_id") REFERENCES "significant_event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "validation_invoice_package_reception" ADD CONSTRAINT "validation_invoice_package_reception_receipt_package_invoi_fkey" FOREIGN KEY ("receipt_package_invoice_id") REFERENCES "receipt_package_invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contingency" ADD CONSTRAINT "contingency_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contingency" ADD CONSTRAINT "contingency_sector_document_id_fkey" FOREIGN KEY ("sector_document_id") REFERENCES "sector_document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contingency" ADD CONSTRAINT "contingency_branch_office_id_fkey" FOREIGN KEY ("branch_office_id") REFERENCES "branch_office"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "significant_event_contingency" ADD CONSTRAINT "significant_event_contingency_significant_event_id_fkey" FOREIGN KEY ("significant_event_id") REFERENCES "significant_event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "significant_event_contingency" ADD CONSTRAINT "significant_event_contingency_contingency_id_fkey" FOREIGN KEY ("contingency_id") REFERENCES "contingency"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "numbering_sequence" ADD CONSTRAINT "numbering_sequence_branch_office_id_fkey" FOREIGN KEY ("branch_office_id") REFERENCES "branch_office"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "numbering_sequence" ADD CONSTRAINT "numbering_sequence_point_sale_id_fkey" FOREIGN KEY ("point_sale_id") REFERENCES "point_sale"("id") ON DELETE SET NULL ON UPDATE CASCADE;
