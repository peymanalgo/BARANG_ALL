using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1861

namespace BARANG.Core.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ShipmentReturnsLifecycle : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // تغییر نام ستون OrderId به order_id فقط در دیتابیس‌هایی که هنوز PascalCase دارند (dev از قبل تغییر کرده)
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='barang' AND table_name='order_service_selections' AND column_name='OrderId') THEN
                        EXECUTE 'ALTER TABLE barang.order_service_selections DROP CONSTRAINT IF EXISTS "FK_order_service_selections_orders_company_id_OrderId"';
                        EXECUTE 'ALTER TABLE barang.order_service_selections RENAME COLUMN "OrderId" TO order_id';
                    END IF;
                    EXECUTE 'ALTER TABLE barang.order_service_selections DROP CONSTRAINT IF EXISTS "FK_order_service_selections_orders_company_id_order_id"';
                    EXECUTE 'ALTER TABLE barang.order_service_selections ADD CONSTRAINT "FK_order_service_selections_orders_company_id_order_id" FOREIGN KEY (company_id, order_id) REFERENCES barang.orders (company_id, id) ON DELETE RESTRICT';
                END $$;
                """ );

            migrationBuilder.AddColumn<string>(
                name: "disposition",
                schema: "barang",
                table: "shipment_returns",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "Pending");

            migrationBuilder.AddColumn<decimal>(
                name: "refund_amount",
                schema: "barang",
                table: "shipment_returns",
                type: "numeric(18,4)",
                precision: 18,
                scale: 4,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "restock_status",
                schema: "barang",
                table: "shipment_returns",
                type: "character varying(30)",
                maxLength: 30,
                nullable: false,
                defaultValue: "SkippedNoReturnsWarehouse");

            migrationBuilder.AddColumn<Guid>(
                name: "returns_warehouse_id",
                schema: "barang",
                table: "shipment_returns",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "customer_return_requests",
                schema: "barang",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    company_id = table.Column<Guid>(type: "uuid", nullable: false),
                    customer_id = table.Column<Guid>(type: "uuid", nullable: false),
                    order_id = table.Column<Guid>(type: "uuid", nullable: false),
                    order_item_id = table.Column<Guid>(type: "uuid", nullable: false),
                    quantity = table.Column<decimal>(type: "numeric(18,4)", precision: 18, scale: 4, nullable: false),
                    uom_code = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    reason_code = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    reason_text = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    decision_reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    requested_by_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    requested_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    decided_by_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    decided_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    decision_return_id = table.Column<Guid>(type: "uuid", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_customer_return_requests", x => x.id);
                    table.UniqueConstraint("AK_customer_return_requests_company_id_id", x => new { x.company_id, x.id });
                });

            migrationBuilder.CreateIndex(
                name: "ix_customer_return_requests_company",
                schema: "barang",
                table: "customer_return_requests",
                column: "company_id");

            migrationBuilder.CreateIndex(
                name: "ix_customer_return_requests_company_order_status",
                schema: "barang",
                table: "customer_return_requests",
                columns: new[] { "company_id", "order_id", "status" });

            // مقدار اولیهٔ وضعیت‌ها برای رکوردهای تاریخی مرجوعی
            migrationBuilder.Sql("""
                UPDATE barang.shipment_returns SET disposition='Pending';
                UPDATE barang.shipment_returns SET restock_status=CASE WHEN returns_warehouse_id IS NULL THEN 'SkippedNoReturnsWarehouse' ELSE 'Restocked' END;
                """ );

            // واژه‌نامهٔ سراسری دلایل مرجوعی — سه گام جدا تا هر دستور نتیجهٔ دستور قبل را ببیند
            migrationBuilder.Sql("""
                INSERT INTO barang.lookup_types(id,company_id,code,display_name,scope,is_system,is_active,allow_custom_values,created_at_utc,updated_at_utc,version)
                SELECT gen_random_uuid(),NULL,'order.return.reason','دلیل مرجوعی','Global',true,true,false,now(),now(),1
                WHERE NOT EXISTS(SELECT 1 FROM barang.lookup_types WHERE code='order.return.reason');
                """ );

            migrationBuilder.Sql("""
                INSERT INTO barang.lookup_values(id,lookup_type_id,company_id,code,display_order,is_active,is_system,created_at_utc,updated_at_utc,version)
                SELECT gen_random_uuid(),lt.id,NULL,v.code,v.ord,true,true,now(),now(),1
                FROM barang.lookup_types lt
                CROSS JOIN (VALUES
                  ('DAMAGED',1),('WRONG_ITEM',2),('QUALITY',3),('INCOMPLETE',4),('CUSTOMER_REMORSE',5),('LATE_DELIVERY',6)
                ) AS v(code,ord)
                WHERE lt.code='order.return.reason'
                  AND NOT EXISTS(SELECT 1 FROM barang.lookup_values lv WHERE lv.lookup_type_id=lt.id AND lv.code=v.code);
                """ );

            migrationBuilder.Sql("""
                INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
                SELECT gen_random_uuid(),lv.id,NULL,t.culture,t.name,NULL,now(),now(),1
                FROM barang.lookup_values lv
                JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id AND lt.code='order.return.reason'
                JOIN (VALUES
                  ('DAMAGED','fa','کالای آسیب‌دیده'),('DAMAGED','en','Damaged item'),('DAMAGED','ar','صنف تالف'),('DAMAGED','de','Beschädigter Artikel'),('DAMAGED','es','Artículo dañado'),('DAMAGED','fr','Article endommagé'),('DAMAGED','it','Articolo danneggiato'),('DAMAGED','nl','Beschadigd artikel'),('DAMAGED','pt','Item danificado'),
                  ('WRONG_ITEM','fa','کالای اشتباه'),('WRONG_ITEM','en','Wrong item'),('WRONG_ITEM','ar','صنف خاطئ'),('WRONG_ITEM','de','Falscher Artikel'),('WRONG_ITEM','es','Artículo equivocado'),('WRONG_ITEM','fr','Mauvais article'),('WRONG_ITEM','it','Articolo sbagliato'),('WRONG_ITEM','nl','Verkeerd artikel'),('WRONG_ITEM','pt','Item errado'),
                  ('QUALITY','fa','کیفیت نامطلوب'),('QUALITY','en','Quality issue'),('QUALITY','ar','مشكلة في الجودة'),('QUALITY','de','Qualitätsproblem'),('QUALITY','es','Problema de calidad'),('QUALITY','fr','Problème de qualité'),('QUALITY','it','Problema di qualità'),('QUALITY','nl','Kwaliteitsprobleem'),('QUALITY','pt','Problema de qualidade'),
                  ('INCOMPLETE','fa','ناقص/فاقد قطعه'),('INCOMPLETE','en','Incomplete/Missing parts'),('INCOMPLETE','ar','ناقص/أجزاء مفقودة'),('INCOMPLETE','de','Unvollständig/Teile fehlen'),('INCOMPLETE','es','Incompleto/Piezas faltantes'),('INCOMPLETE','fr','Incomplet/Pièces manquantes'),('INCOMPLETE','it','Incompleto/Parti mancanti'),('INCOMPLETE','nl','Onvolledig/Onderdelen ontbreken'),('INCOMPLETE','pt','Incompleto/Peças faltando'),
                  ('CUSTOMER_REMORSE','fa','انصراف مشتری'),('CUSTOMER_REMORSE','en','Customer changed mind'),('CUSTOMER_REMORSE','ar','تغيير رأي العميل'),('CUSTOMER_REMORSE','de','Kunde hat es sich anders überlegt'),('CUSTOMER_REMORSE','es','El cliente cambió de opinión'),('CUSTOMER_REMORSE','fr','Le client a changé d’avis'),('CUSTOMER_REMORSE','it','Il cliente ha cambiato idea'),('CUSTOMER_REMORSE','nl','Klant bedenkt zich'),('CUSTOMER_REMORSE','pt','Cliente mudou de ideia'),
                  ('LATE_DELIVERY','fa','تحویل دیرهنگام'),('LATE_DELIVERY','en','Late delivery'),('LATE_DELIVERY','ar','تسليم متأخر'),('LATE_DELIVERY','de','Verspätete Lieferung'),('LATE_DELIVERY','es','Entrega tardía'),('LATE_DELIVERY','fr','Livraison en retard'),('LATE_DELIVERY','it','Consegna in ritardo'),('LATE_DELIVERY','nl','Late levering'),('LATE_DELIVERY','pt','Entrega atrasada')
                ) AS t(code,culture,name) ON t.code=lv.code
                WHERE NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture=t.culture);
                """ );
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DELETE FROM barang.lookup_value_translations tr
                USING barang.lookup_values lv, barang.lookup_types lt
                WHERE tr.lookup_value_id=lv.id AND lv.lookup_type_id=lt.id AND lt.code='order.return.reason';
                DELETE FROM barang.lookup_values lv USING barang.lookup_types lt WHERE lv.lookup_type_id=lt.id AND lt.code='order.return.reason';
                DELETE FROM barang.lookup_types lt WHERE lt.code='order.return.reason';
                """ );

            migrationBuilder.DropTable(
                name: "customer_return_requests",
                schema: "barang");

            migrationBuilder.DropColumn(
                name: "disposition",
                schema: "barang",
                table: "shipment_returns");

            migrationBuilder.DropColumn(
                name: "refund_amount",
                schema: "barang",
                table: "shipment_returns");

            migrationBuilder.DropColumn(
                name: "restock_status",
                schema: "barang",
                table: "shipment_returns");

            migrationBuilder.DropColumn(
                name: "returns_warehouse_id",
                schema: "barang",
                table: "shipment_returns");
        }
    }
}
