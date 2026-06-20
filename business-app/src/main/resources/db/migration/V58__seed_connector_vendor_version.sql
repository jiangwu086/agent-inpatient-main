-- V58 · 补 connector_source.vendor_version
-- mock-his / pumch 等 connector 的 vendor_version 之前没 seed，UI 显示 —。
-- 用户截图反复抓到。

UPDATE connector_source SET vendor_version = '1.0.0-dev' WHERE code = 'mock-his-dev' AND (vendor_version IS NULL OR vendor_version = '');
UPDATE connector_source SET vendor_version = '2024.R1' WHERE code = 'his-pumch' AND (vendor_version IS NULL OR vendor_version = '');
UPDATE connector_source SET vendor_version = '0.1.0' WHERE vendor_version IS NULL OR vendor_version = '';
