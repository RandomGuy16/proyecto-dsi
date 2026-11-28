-- Datos académicos; ejecutar después de la migración. Reejecutable.
begin;
insert into public.zones(id,name) values
 ('10000000-0000-4000-8000-000000000001','Norte'),('10000000-0000-4000-8000-000000000002','Norte Chico'),
 ('10000000-0000-4000-8000-000000000003','Sur'),('10000000-0000-4000-8000-000000000004','Centro'),('10000000-0000-4000-8000-000000000005','Selva') on conflict do nothing;
insert into public.catalogs(id,name,description) values('20000000-0000-4000-8000-000000000001','Portafolio general','Catálogo académico Colombina') on conflict do nothing;
insert into public.products(id,sku,name,description,category,base_price,stock_simulated) values
 ('30000000-0000-4000-8000-000000000001','BBB-001','Bon Bon Bum','Caja de paletas con chicle','Confitería',50.00,1000),
 ('30000000-0000-4000-8000-000000000002','NUC-001','Nucita','Caja de crema de chocolate y vainilla','Chocolatería',40.00,500),
 ('30000000-0000-4000-8000-000000000003','CRA-001','Crakeñas','Caja de galletas saladas','Galletas',30.00,800) on conflict do nothing;
insert into public.catalog_products(catalog_id,product_id) select '20000000-0000-4000-8000-000000000001',id from public.products where id in ('30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000003') on conflict do nothing;
commit;
