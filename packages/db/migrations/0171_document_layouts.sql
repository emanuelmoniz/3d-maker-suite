-- 6.5.0 Step 5: templates built from sections (ADR-0026). The layouts are named for their envelope:
-- the branding left of a DL window is the EU envelope, the branding right of a #10 window the US
-- one. Each template's content becomes sections when the server starts (Markdown can't be read here).
UPDATE `document_templates` SET `layout` = 'usEnvelope' WHERE `layout` = 'brandingRight';--> statement-breakpoint
UPDATE `document_templates` SET `layout` = 'euEnvelope' WHERE `layout` NOT IN ('euEnvelope', 'usEnvelope', 'blank');
