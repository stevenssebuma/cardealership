# Admin Dashboard

`AdminDashboard.tsx` provides the authenticated export operations workspace at
`/Admin/inventory`. Its inventory, quotes, payments, shipment milestones, and
promotion records are loaded and saved through the admin export API.

The workspace requires the additive PostgreSQL migration
`backend/migrations/20261212_export_operations.sql` and
`backend/migrations/20261214_public_storefront.sql` on existing databases.

## Supporting components

- `AdminListingsTable.tsx`
- `DeleteConfirmModal.tsx`
