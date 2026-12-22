BEGIN TRANSACTION;
CREATE TABLE activities (
	id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT, 
	type VARCHAR NOT NULL, 
	contact_id INTEGER, 
	deal_id INTEGER, 
	description VARCHAR NOT NULL, 
	happened_at VARCHAR NOT NULL, 
	follow_up_date VARCHAR, 
	done BOOLEAN NOT NULL, 
	created_at VARCHAR NOT NULL, 
	CHECK (type IN ('note', 'call', 'email')), 
	CHECK ((contact_id IS NULL) != (deal_id IS NULL)), 
	CHECK (follow_up_date IS NOT NULL OR done IS 0), 
	FOREIGN KEY(contact_id) REFERENCES contacts (id) ON DELETE CASCADE, 
	FOREIGN KEY(deal_id) REFERENCES deals (id) ON DELETE CASCADE
);
INSERT INTO "activities" VALUES(1,'call',1,NULL,'Asked for a quote','2026-12-03T10:00:00.000Z','2026-12-21',0,'2026-12-03T10:00:00.000Z');
INSERT INTO "activities" VALUES(2,'note',NULL,1,'Wants training','2026-12-04T10:00:00.000Z','2026-12-05',1,'2026-12-04T10:00:00.000Z');
INSERT INTO "activities" VALUES(3,'email',2,NULL,'Sent the overview, with an emoji 🐟','2026-12-05T10:00:00.000Z',NULL,0,'2026-12-05T10:00:00.000Z');
CREATE TABLE contacts (
	id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT, 
	name VARCHAR NOT NULL, 
	email VARCHAR, 
	phone VARCHAR, 
	job_title VARCHAR, 
	organization_id INTEGER, 
	status VARCHAR NOT NULL, 
	created_at VARCHAR NOT NULL, 
	CHECK (status IN ('lead', 'qualified', 'customer')), 
	FOREIGN KEY(organization_id) REFERENCES organizations (id) ON DELETE SET NULL
);
INSERT INTO "contacts" VALUES(1,'Priya Shah','priya@harborfoods.example','(212) 555-0142','Warehouse Manager',1,'qualified','2026-11-11T10:00:00.000Z');
INSERT INTO "contacts" VALUES(2,'Leo Fontaine',NULL,NULL,NULL,NULL,'lead','2026-11-12T10:00:00.000Z');
INSERT INTO "contacts" VALUES(4,'Sofia Marino',NULL,'(312) 555-0110',NULL,2,'customer','2026-11-14T10:00:00.000Z');
CREATE TABLE deals (
	id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT, 
	name VARCHAR NOT NULL, 
	organization_id INTEGER, 
	contact_id INTEGER, 
	stage VARCHAR NOT NULL, 
	value INTEGER NOT NULL, 
	probability INTEGER NOT NULL, 
	close_date VARCHAR, 
	position INTEGER NOT NULL, 
	created_at VARCHAR NOT NULL, 
	CHECK (stage IN ('New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost')), 
	CHECK (value BETWEEN 0 AND 999999999), 
	CHECK (probability BETWEEN 0 AND 100), 
	CHECK (stage IN ('New', 'Qualified', 'Proposal', 'Negotiation') OR close_date IS NOT NULL), 
	CHECK (stage != 'Won' OR probability = 100), 
	CHECK (stage != 'Lost' OR probability = 0), 
	FOREIGN KEY(organization_id) REFERENCES organizations (id) ON DELETE SET NULL, 
	FOREIGN KEY(contact_id) REFERENCES contacts (id) ON DELETE SET NULL
);
INSERT INTO "deals" VALUES(1,'Warehouse scanners',1,1,'Won',46000,100,'2026-12-18',0,'2026-11-20T10:00:00.000Z');
INSERT INTO "deals" VALUES(2,'Recipe database',2,NULL,'New',7600,10,NULL,0,'2026-11-21T10:00:00.000Z');
INSERT INTO "deals" VALUES(3,'Shelving',1,4,'Lost',1000,0,'2026-12-10',0,'2026-11-22T10:00:00.000Z');
INSERT INTO "deals" VALUES(5,'Till support',NULL,NULL,'Proposal',0,55,'2027-02-01',0,'2026-11-24T10:00:00.000Z');
CREATE TABLE organizations (
	id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT, 
	name VARCHAR NOT NULL, 
	website VARCHAR, 
	industry VARCHAR, 
	notes VARCHAR, 
	created_at VARCHAR NOT NULL
);
INSERT INTO "organizations" VALUES(1,'Harbor Foods','https://harborfoods.example','Food and drink','Two warehouses','2026-11-01T10:00:00.000Z');
INSERT INTO "organizations" VALUES(2,'Bluebird Bakery',NULL,NULL,NULL,'2026-11-02T10:00:00.000Z');
INSERT INTO "organizations" VALUES(4,'Café Olé','https://cafe.example','Food and drink','Notes with
a new line','2026-11-04T10:00:00.000Z');
CREATE TABLE stage_changes (
	id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT, 
	deal_id INTEGER, 
	from_stage VARCHAR NOT NULL, 
	to_stage VARCHAR NOT NULL, 
	changed_at VARCHAR NOT NULL, 
	"before" JSON, 
	FOREIGN KEY(deal_id) REFERENCES deals (id) ON DELETE CASCADE
);
INSERT INTO "stage_changes" VALUES(1,1,'New','Proposal','2026-12-02T15:00:00.000Z',NULL);
INSERT INTO "stage_changes" VALUES(2,3,'New','Lost','2026-12-10T15:00:00.000Z',NULL);
INSERT INTO "stage_changes" VALUES(3,1,'Proposal','Won','2026-12-18T19:00:00.000Z','{"position": 0, "probability": 55, "close_date": "2027-01-15", "contact_id": 1, "contact_status": "qualified"}');
CREATE INDEX ix_contacts_organization_id ON contacts (organization_id);
CREATE INDEX ix_deals_organization_id ON deals (organization_id);
CREATE INDEX ix_deals_contact_id ON deals (contact_id);
CREATE INDEX ix_activities_contact_id ON activities (contact_id);
CREATE INDEX ix_activities_deal_id ON activities (deal_id);
CREATE INDEX ix_stage_changes_deal_id ON stage_changes (deal_id);
DELETE FROM "sqlite_sequence";
INSERT INTO "sqlite_sequence" VALUES('organizations',5);
INSERT INTO "sqlite_sequence" VALUES('contacts',4);
INSERT INTO "sqlite_sequence" VALUES('deals',5);
INSERT INTO "sqlite_sequence" VALUES('stage_changes',3);
INSERT INTO "sqlite_sequence" VALUES('activities',4);
COMMIT;
