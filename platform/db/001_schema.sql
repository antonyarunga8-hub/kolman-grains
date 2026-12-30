-- Kolman Grains platform schema. PostgreSQL 15 or newer.
-- Types, required fields and links are read from here at runtime to build forms
-- and validation, so this file is the single definition of the data model.

create type user_status as enum ('invited','active','suspended');
create type priority as enum ('low','normal','high','urgent');
create type qualification as enum ('unqualified','qualified','disqualified');
create type stage_kind as enum ('open','won','lost','after');
create type lead_source as enum ('website','mobile_app','phone','email','referral','event','campaign','walk_in','other');
create type enquiry_status as enum ('new','in_crm','spam','closed');
create type comm_channel as enum ('email','phone','whatsapp','sms','meeting','website','app','other');
create type comm_direction as enum ('inbound','outbound');
create type task_status as enum ('open','in_progress','done','cancelled');
create type supplier_kind as enum ('unknown','manufacturer','distributor','agent');
create type verification_status as enum ('unverified','in_review','verified','rejected');
create type relationship_status as enum ('prospect','active','inactive');
create type product_status as enum ('draft','unverified','awaiting_client','verified','discontinued');
create type availability as enum ('unknown','in_stock','made_to_order','unavailable');
create type file_role as enum ('image','datasheet','manual','certificate','brochure');
create type sourcing_status as enum ('open','researching','quoting','comparing','approved','ordered','received','closed','cancelled');
create type po_status as enum ('draft','pending_approval','approved','sent','received','closed','cancelled');
create type quote_status as enum ('draft','pending_approval','approved','sent','accepted','rejected','expired','superseded');
create type order_status as enum ('confirmed','in_preparation','dispatched','delivered','closed','cancelled');
create type shipment_status as enum ('planned','in_transit','delivered','problem');
create type stock_kind as enum ('receipt','dispatch','adjustment');
create type ticket_category as enum ('product_question','fault','delivery','installation','training','billing','other');
create type ticket_status as enum ('open','in_progress','waiting','resolved','closed');
create type file_category as enum ('product','supplier','certificate','company','customer','marketing','proposal','quotation','order','support','website');
create type visibility as enum ('internal','customer','public');
create type review_status as enum ('draft','in_review','approved','rejected');
create type content_kind as enum ('page','article','case_study','testimonial','faq');
create type content_status as enum ('draft','in_review','approved','scheduled','published','archived');
create type campaign_status as enum ('planned','active','paused','completed','cancelled');
create type channel as enum ('website','linkedin','instagram','facebook','youtube','email','whatsapp','print');
create type entry_status as enum ('draft','in_review','changes_requested','approved','scheduled','published','failed','cancelled');
create type metric_name as enum ('reach','impressions','engagement','clicks','video_views','leads');
create type metric_source as enum ('manual','imported');
create type outbox_status as enum ('queued','held','sent','failed');
create type info_status as enum ('outstanding','received','verified');
create type token_purpose as enum ('activate','reset');

-- Human-readable references such as ENQ-2027-0001.
create table counters (prefix text, year integer, n integer not null, primary key (prefix, year));
create function next_ref(p text) returns text language sql as $$
  insert into counters values (p, extract(year from now())::int, 1)
  on conflict (prefix, year) do update set n = counters.n + 1
  returning p || '-' || year || '-' || lpad(n::text, 4, '0') $$;

create function touch() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- Identity ---------------------------------------------------------------
create table roles (
  id integer generated always as identity primary key,
  key text not null unique, name text not null, description text,
  permissions text[] not null default '{}', is_system boolean not null default false);
create table organizations (
  id integer generated always as identity primary key,
  name text not null, kind text, website text, country text, region text, address text, description text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table users (
  id integer generated always as identity primary key,
  email text not null unique check (email = lower(email)), name text not null, phone text,
  password_hash text, status user_status not null default 'invited',
  role_id integer not null references roles, customer_id integer,
  notification_prefs jsonb not null default '{}', last_login_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table sessions (
  id integer generated always as identity primary key,
  user_id integer not null references users on delete cascade, token_hash text not null unique,
  kind text not null, user_agent text, created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(), expires_at timestamptz not null);
create index on sessions (user_id);
create table auth_tokens (
  id integer generated always as identity primary key,
  user_id integer not null references users on delete cascade, purpose token_purpose not null,
  token_hash text not null unique, expires_at timestamptz not null, used_at timestamptz);
create table rate_limits (key text primary key, window_start timestamptz not null, count integer not null);
create table settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());

-- CRM --------------------------------------------------------------------
create table customers (
  id integer generated always as identity primary key,
  reference text not null unique default next_ref('CUS'),
  name text not null, email text, phone text, organization_id integer references organizations,
  customer_type text, country text, region text, product_interests text[] not null default '{}',
  owner_id integer references users, status relationship_status not null default 'prospect',
  marketing_consent boolean not null default false, consent_recorded_at timestamptz, consent_source text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index on customers (lower(email));
alter table users add foreign key (customer_id) references customers;
create table pipeline_stages (
  id integer generated always as identity primary key,
  name text not null unique, position integer not null, kind stage_kind not null default 'open', is_active boolean not null default true);
create table campaigns (
  id integer generated always as identity primary key,
  reference text not null unique default next_ref('CMP'),
  name text not null, objective text, audience text, key_message text, start_on date, end_on date,
  status campaign_status not null default 'planned', owner_id integer references users,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (end_on is null or start_on is null or end_on >= start_on));
create table leads (
  id integer generated always as identity primary key,
  reference text not null unique default next_ref('LEAD'),
  title text not null, contact_name text, email text, phone text, country text,
  organization_id integer references organizations, customer_id integer references customers,
  source lead_source not null default 'other', campaign_id integer references campaigns,
  product_interest text, description text, priority priority not null default 'normal',
  qualification qualification not null default 'unqualified',
  stage_id integer not null references pipeline_stages, owner_id integer references users,
  estimated_value numeric(14,2) check (estimated_value >= 0), currency char(3),
  next_follow_up_on date, expected_close_on date, lost_reason text, stage_changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index on leads (stage_id); create index on leads (owner_id); create index on leads (customer_id);
create table enquiries (
  id integer generated always as identity primary key,
  reference text not null unique default next_ref('ENQ'),
  external_id text unique, channel lead_source not null, name text not null, email text not null, phone text,
  organisation_type text, country text, subject text, interest text, message text not null,
  status enquiry_status not null default 'new', lead_id integer references leads, customer_id integer references customers,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index on enquiries (created_at); create index on enquiries (lower(email));

-- Suppliers and products --------------------------------------------------
create table suppliers (
  id integer generated always as identity primary key,
  reference text not null unique default next_ref('SUP'),
  name text not null, legal_name text, kind supplier_kind not null default 'unknown',
  website text, email text, phone text, country text, product_categories text[] not null default '{}',
  relationship relationship_status not null default 'prospect',
  verification verification_status not null default 'unverified', verification_basis text,
  verified_by integer references users, verified_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table contacts (
  id integer generated always as identity primary key,
  customer_id integer references customers on delete cascade, supplier_id integer references suppliers on delete cascade,
  name text not null, role_title text, email text, phone text, preferred_channel comm_channel,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (num_nonnulls(customer_id, supplier_id) = 1));
create table product_categories (
  id integer generated always as identity primary key,
  name text not null unique, slug text not null unique, description text, position integer not null default 0);
create table files (
  id integer generated always as identity primary key,
  name text not null, mime text not null, size integer not null, sha256 text not null,
  category file_category not null, visibility visibility not null default 'internal',
  customer_id integer references customers, entity text, entity_id integer,
  version integer not null default 1, previous_id integer references files,
  alt_text text, source_attribution text, usage_rights text, width integer, height integer,
  asset_code text, campaign_id integer references campaigns, platform channel, format text,
  review_status review_status not null default 'draft', uploaded_by integer references users,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index on files (entity, entity_id); create index on files (category); create index on files (asset_code);
create table file_data (file_id integer primary key references files on delete cascade, data bytea not null);
create table products (
  id integer generated always as identity primary key,
  sku text unique, name text not null, slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  category_id integer not null references product_categories, summary text, description text,
  manufacturer_id integer references suppliers, supplier_id integer references suppliers,
  country_of_origin text, availability availability not null default 'unknown', lead_time text, warranty text,
  price numeric(14,2) check (price >= 0), currency char(3), price_confirmed boolean not null default false,
  seo_title text, seo_description text,
  status product_status not null default 'draft', verification_evidence text,
  verified_by integer references users, verified_at timestamptz, is_published boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (not is_published or status = 'verified'));
create table product_specifications (
  id integer generated always as identity primary key,
  product_id integer not null references products on delete cascade, name text not null, value text not null, unit text,
  source text, is_verified boolean not null default false, position integer not null default 0);
create table product_files (
  id integer generated always as identity primary key,
  product_id integer not null references products on delete cascade, file_id integer not null references files,
  role file_role not null, position integer not null default 0, unique (product_id, file_id));
create table product_relations (
  id integer generated always as identity primary key,
  product_id integer not null references products on delete cascade, related_id integer not null references products on delete cascade,
  unique (product_id, related_id), check (product_id <> related_id));

-- Sourcing and procurement ------------------------------------------------
create table supplier_evidence (
  id integer generated always as identity primary key,
  supplier_id integer not null references suppliers on delete cascade, kind text not null, finding text not null,
  source_url text not null, accessed_on date not null, file_id integer references files, user_id integer references users,
  created_at timestamptz not null default now());
create table sourcing_requests (
  id integer generated always as identity primary key,
  reference text not null unique default next_ref('SRC'),
  title text not null, product_id integer references products, requirements text not null, quantity numeric(14,2), unit text,
  needed_by date, destination_country text, status sourcing_status not null default 'open',
  requested_by integer references users, owner_id integer references users, selected_quote_id integer,
  approved_by integer references users, approved_at timestamptz, approval_note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table sourcing_candidates (
  id integer generated always as identity primary key,
  sourcing_request_id integer not null references sourcing_requests on delete cascade,
  supplier_id integer references suppliers, company_name text not null, product_name text,
  source_url text not null, accessed_on date not null, evidence text not null, country_of_origin text,
  minimum_order text, lead_time text, availability text, shipping_notes text, specification text,
  created_at timestamptz not null default now());
create table supplier_quotes (
  id integer generated always as identity primary key,
  reference text not null unique default next_ref('SQ'),
  sourcing_request_id integer not null references sourcing_requests on delete cascade,
  supplier_id integer not null references suppliers, received_on date not null, valid_until date,
  currency char(3) not null, unit_price numeric(14,2) not null check (unit_price >= 0), quantity numeric(14,2) not null check (quantity > 0),
  shipping_cost numeric(14,2) not null default 0 check (shipping_cost >= 0), minimum_order text, lead_time_days integer check (lead_time_days >= 0),
  incoterm text, country_of_origin text, specification text, file_id integer references files,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
alter table sourcing_requests add foreign key (selected_quote_id) references supplier_quotes;
create table purchase_orders (
  id integer generated always as identity primary key,
  reference text not null unique default next_ref('PO'),
  supplier_id integer not null references suppliers, sourcing_request_id integer references sourcing_requests,
  supplier_quote_id integer references supplier_quotes, currency char(3) not null, total numeric(14,2) not null default 0,
  status po_status not null default 'draft', expected_on date, terms text, created_by integer references users,
  approved_by integer references users, approved_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table purchase_order_items (
  id integer generated always as identity primary key,
  purchase_order_id integer not null references purchase_orders on delete cascade, product_id integer references products,
  description text not null, quantity numeric(14,2) not null check (quantity > 0), unit text, unit_price numeric(14,2) not null check (unit_price >= 0));

-- Sales ------------------------------------------------------------------
create table quotations (
  id integer generated always as identity primary key,
  reference text not null default next_ref('QUO'), revision integer not null default 1, previous_id integer references quotations,
  customer_id integer not null references customers, lead_id integer references leads, currency char(3) not null,
  discount_pct numeric(5,2) not null default 0 check (discount_pct between 0 and 100),
  tax_label text, tax_pct numeric(5,2) not null default 0 check (tax_pct between 0 and 100),
  subtotal numeric(14,2) not null default 0, total numeric(14,2) not null default 0,
  valid_until date, terms text, notes text, status quote_status not null default 'draft',
  created_by integer references users, approved_by integer references users, approved_at timestamptz,
  sent_at timestamptz, decided_at timestamptz, decision_note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (reference, revision));
create table quotation_items (
  id integer generated always as identity primary key,
  quotation_id integer not null references quotations on delete cascade, product_id integer references products,
  description text not null, quantity numeric(14,2) not null check (quantity > 0), unit text,
  unit_price numeric(14,2) not null check (unit_price >= 0), position integer not null default 0);
create table orders (
  id integer generated always as identity primary key,
  reference text not null unique default next_ref('ORD'),
  quotation_id integer unique references quotations, customer_id integer not null references customers,
  currency char(3) not null, total numeric(14,2) not null default 0, status order_status not null default 'confirmed',
  delivery_contact text, delivery_address text, expected_on date, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table order_items (
  id integer generated always as identity primary key,
  order_id integer not null references orders on delete cascade, product_id integer references products,
  description text not null, quantity numeric(14,2) not null check (quantity > 0), unit text, unit_price numeric(14,2) not null);
create table shipments (
  id integer generated always as identity primary key,
  order_id integer references orders on delete cascade, purchase_order_id integer references purchase_orders on delete cascade,
  carrier text, tracking_reference text, status shipment_status not null default 'planned', dispatched_on date, delivered_on date, notes text,
  created_at timestamptz not null default now(), check (num_nonnulls(order_id, purchase_order_id) = 1));
create table warehouses (
  id integer generated always as identity primary key,
  name text not null unique, country text, location text, is_active boolean not null default true);
create table stock_movements (
  id integer generated always as identity primary key,
  product_id integer not null references products, warehouse_id integer not null references warehouses,
  kind stock_kind not null, quantity numeric(14,2) not null check (quantity <> 0), reason text not null,
  order_id integer references orders, purchase_order_id integer references purchase_orders, user_id integer references users,
  created_at timestamptz not null default now(),
  check (kind = 'adjustment' or (kind = 'receipt') = (quantity > 0)));
create index on stock_movements (product_id, warehouse_id);
create table reorder_levels (
  id integer generated always as identity primary key,
  product_id integer not null references products on delete cascade, warehouse_id integer not null references warehouses,
  threshold numeric(14,2) not null check (threshold >= 0), unique (product_id, warehouse_id));

-- Support ----------------------------------------------------------------
create table tickets (
  id integer generated always as identity primary key,
  reference text not null unique default next_ref('TKT'),
  subject text not null, description text not null, category ticket_category not null default 'other', priority priority not null default 'normal',
  status ticket_status not null default 'open', customer_id integer references customers, order_id integer references orders,
  contact_name text, email text, channel lead_source not null default 'other', assignee_id integer references users,
  is_escalated boolean not null default false, resolution text, resolved_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index on tickets (status); create index on tickets (customer_id);
create table ticket_messages (
  id integer generated always as identity primary key,
  ticket_id integer not null references tickets on delete cascade, user_id integer references users,
  body text not null, is_internal boolean not null default false, created_at timestamptz not null default now());

-- Shared work ------------------------------------------------------------
create table communications (
  id integer generated always as identity primary key,
  customer_id integer references customers, lead_id integer references leads, supplier_id integer references suppliers,
  channel comm_channel not null, direction comm_direction not null, subject text, body text not null,
  occurred_at timestamptz not null default now(), user_id integer references users,
  check (num_nonnulls(customer_id, lead_id, supplier_id) >= 1));
create table notes (
  id integer generated always as identity primary key,
  entity text not null, entity_id integer not null, body text not null, user_id integer references users,
  created_at timestamptz not null default now());
create index on notes (entity, entity_id);
create table tasks (
  id integer generated always as identity primary key,
  title text not null, description text, status task_status not null default 'open', priority priority not null default 'normal',
  assignee_id integer references users, due_on date, lead_id integer references leads, customer_id integer references customers,
  campaign_id integer references campaigns, sourcing_request_id integer references sourcing_requests, team_role text,
  created_by integer references users, completed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index on tasks (assignee_id, status);

-- Website content --------------------------------------------------------
create table content_items (
  id integer generated always as identity primary key,
  kind content_kind not null, slug text not null, title text not null, status content_status not null default 'draft',
  data jsonb not null default '{}', published_data jsonb, version integer not null default 1,
  author_id integer references users, editor_id integer references users, publish_at timestamptz, published_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (kind, slug));
create table content_revisions (
  id integer generated always as identity primary key,
  content_id integer not null references content_items on delete cascade, version integer not null, title text not null,
  data jsonb not null, action text not null, note text, user_id integer references users, created_at timestamptz not null default now());
create index on content_revisions (content_id);
create table redirects (
  id integer generated always as identity primary key,
  from_path text not null unique check (from_path like '/%'), to_path text not null check (to_path ~ '^(/[^/]|/$|https://)'),
  code integer not null default 301 check (code in (301,302)), is_active boolean not null default true);

-- Marketing --------------------------------------------------------------
create table social_accounts (
  id integer generated always as identity primary key,
  platform channel not null, handle text not null, url text, is_authorised boolean not null default false, authorised_by text,
  unique (platform, handle));
create table calendar_entries (
  id integer generated always as identity primary key,
  code text not null unique, campaign_id integer references campaigns, title text not null, platform channel not null,
  audience text, objective text, pillar text, format text, publish_on date not null, caption text not null, call_to_action text,
  link_url text, hashtags text, creative_brief text, assignee_id integer references users,
  status entry_status not null default 'draft', reviewer_note text, approved_by integer references users, approved_at timestamptz,
  published_at timestamptz, post_url text, failure_reason text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index on calendar_entries (publish_on);
create table entry_assets (
  id integer generated always as identity primary key,
  entry_id integer not null references calendar_entries on delete cascade, file_id integer not null references files,
  position integer not null default 0, unique (entry_id, file_id));
create table metrics (
  id integer generated always as identity primary key,
  entry_id integer not null references calendar_entries on delete cascade, metric metric_name not null, value integer not null check (value >= 0),
  measured_on date not null, source metric_source not null default 'manual', source_note text not null, user_id integer references users,
  created_at timestamptz not null default now());

-- Operations -------------------------------------------------------------
create table notification_templates (
  id integer generated always as identity primary key,
  event text not null unique, name text not null, subject text not null, body text not null,
  email_enabled boolean not null default true, is_active boolean not null default true);
create table notifications (
  id integer generated always as identity primary key,
  user_id integer not null references users on delete cascade, event text not null, title text not null, body text not null,
  link text, read_at timestamptz, created_at timestamptz not null default now());
create index on notifications (user_id, read_at);
create table outbox (
  id integer generated always as identity primary key,
  to_email text not null, subject text not null, body text not null, event text not null, status outbox_status not null default 'queued',
  attempts integer not null default 0, error text, created_at timestamptz not null default now(), sent_at timestamptz);
create table devices (
  id integer generated always as identity primary key,
  user_id integer not null references users on delete cascade, platform text not null check (platform in ('android','ios')),
  token text not null unique, created_at timestamptz not null default now());
create table automation_rules (
  id integer generated always as identity primary key,
  key text not null unique, name text not null, description text, is_active boolean not null default true,
  days integer check (days >= 0), assign_to integer references users, updated_at timestamptz not null default now());
create table automation_log (key text not null, entity text not null, entity_id integer not null, on_day date not null, primary key (key, entity, entity_id, on_day));
create table retention_policies (
  id integer generated always as identity primary key,
  entity text not null unique, name text not null, keep_days integer check (keep_days >= 30), is_active boolean not null default false, approved_note text,
  check (not is_active or (keep_days is not null and approved_note is not null)));
create table client_information (
  id integer generated always as identity primary key,
  item text not null unique, reason text not null, responsible text not null default 'Client', status info_status not null default 'outstanding',
  evidence text, publication_impact text not null, updated_at timestamptz not null default now());
create table audit_events (
  id integer generated always as identity primary key,
  user_id integer references users, action text not null, entity text not null, entity_id integer, detail jsonb,
  ip text, created_at timestamptz not null default now());
create index on audit_events (entity, entity_id); create index on audit_events (created_at);
create function audit_is_append_only() returns trigger language plpgsql as $$ begin
  if tg_op = 'DELETE' and current_setting('kg.retention', true) = 'on' then return old; end if;
  raise exception 'audit events cannot be changed'; end $$;
create trigger audit_guard before update or delete on audit_events for each row execute function audit_is_append_only();

do $$ declare t text; begin
  for t in select table_name from information_schema.columns where table_schema = current_schema() and column_name = 'updated_at' loop
    execute format('create trigger touch_%I before update on %I for each row execute function touch()', t, t);
  end loop; end $$;
