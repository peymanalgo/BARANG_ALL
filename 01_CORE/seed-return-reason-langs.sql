INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'ar','صنف تالف',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='DAMAGED'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='ar');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'de','Beschädigter Artikel',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='DAMAGED'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='de');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'es','Artículo dañado',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='DAMAGED'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='es');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'fr','Article endommagé',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='DAMAGED'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='fr');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'it','Articolo danneggiato',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='DAMAGED'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='it');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'nl','Beschadigd artikel',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='DAMAGED'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='nl');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'pt','Item danificado',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='DAMAGED'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='pt');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'ar','صنف خاطئ',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='WRONG_ITEM'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='ar');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'de','Falscher Artikel',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='WRONG_ITEM'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='de');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'es','Artículo equivocado',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='WRONG_ITEM'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='es');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'fr','Mauvais article',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='WRONG_ITEM'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='fr');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'it','Articolo sbagliato',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='WRONG_ITEM'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='it');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'nl','Verkeerd artikel',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='WRONG_ITEM'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='nl');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'pt','Item errado',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='WRONG_ITEM'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='pt');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'ar','مشكلة في الجودة',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='QUALITY'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='ar');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'de','Qualitätsproblem',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='QUALITY'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='de');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'es','Problema de calidad',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='QUALITY'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='es');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'fr','Problème de qualité',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='QUALITY'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='fr');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'it','Problema di qualità',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='QUALITY'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='it');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'nl','Kwaliteitsprobleem',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='QUALITY'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='nl');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'pt','Problema de qualidade',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='QUALITY'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='pt');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'ar','ناقص/أجزاء مفقودة',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='INCOMPLETE'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='ar');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'de','Unvollständig/Teile fehlen',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='INCOMPLETE'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='de');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'es','Incompleto/Piezas faltantes',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='INCOMPLETE'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='es');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'fr','Incomplet/Pièces manquantes',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='INCOMPLETE'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='fr');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'it','Incompleto/Parti mancanti',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='INCOMPLETE'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='it');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'nl','Onvolledig/Onderdelen ontbreken',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='INCOMPLETE'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='nl');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'pt','Incompleto/Peças faltando',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='INCOMPLETE'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='pt');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'ar','تغيير رأي العميل',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='CUSTOMER_REMORSE'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='ar');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'de','Kunde hat es sich anders überlegt',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='CUSTOMER_REMORSE'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='de');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'es','El cliente cambió de opinión',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='CUSTOMER_REMORSE'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='es');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'fr','Le client a changé d’avis',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='CUSTOMER_REMORSE'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='fr');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'it','Il cliente ha cambiato idea',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='CUSTOMER_REMORSE'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='it');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'nl','Klant bedenkt zich',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='CUSTOMER_REMORSE'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='nl');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'pt','Cliente mudou de ideia',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='CUSTOMER_REMORSE'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='pt');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'ar','تسليم متأخر',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='LATE_DELIVERY'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='ar');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'de','Verspätete Lieferung',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='LATE_DELIVERY'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='de');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'es','Entrega tardía',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='LATE_DELIVERY'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='es');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'fr','Livraison en retard',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='LATE_DELIVERY'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='fr');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'it','Consegna in ritardo',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='LATE_DELIVERY'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='it');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'nl','Late levering',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='LATE_DELIVERY'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='nl');
INSERT INTO barang.lookup_value_translations(id,lookup_value_id,company_id,culture,display_name,description,created_at_utc,updated_at_utc,version)
SELECT gen_random_uuid(),lv.id,NULL,'pt','Entrega atrasada',NULL,now(),now(),1
FROM barang.lookup_values lv
JOIN barang.lookup_types lt ON lt.id=lv.lookup_type_id
WHERE lt.code='order.return.reason' AND lv.code='LATE_DELIVERY'
AND NOT EXISTS(SELECT 1 FROM barang.lookup_value_translations tr WHERE tr.lookup_value_id=lv.id AND tr.culture='pt');
