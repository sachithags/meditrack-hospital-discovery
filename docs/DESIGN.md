# MediTrack Product Design Notes

## Original design direction

MediTrack is a calm, high-clarity operations workspace for equipment and facilities. Its target palette uses deep teal, green, pale mint, warm amber, charcoal, and white. Status is always conveyed with text and icon treatment as well as color. Layout should emphasize scanning, keyboard access, readable density, and predictable responsive behavior.

The design system should use semantic color, typography, spacing, and shape tokens so the same roles remain consistent across landing, authentication, hospital selection, and operational modules. This follows the general theming practice of defining reusable semantic roles and accessible color/type scales, not copying a platform UI. See [Material 3 theming guidance](https://developer.android.com/codelabs/m3-design-theming).

## Reference research

- The Mediso case study highlights at-a-glance readability for time-pressured hospital operations and a shared visual language for data-heavy views. MediTrack applies that idea to equipment/facility operations and excludes patient clinical records. [Mediso dashboard case study](https://maniruzzamanjubayer.com/case-studies/mediso-hospital-dashboard)
- ICTHospital groups workflows across hospital departments. MediTrack uses clear operational modules but keeps its product scope to inventory, beds/wards, and maintenance. [ICTHospital repository](https://github.com/ictinnovations/ICTHospital)
- Medbrains demonstrates a broad hospital operating-system structure. MediTrack adopts modular navigation as a planning pattern, while avoiding patient records and clinical workflows. [Medbrains repository](https://github.com/medbrains/medbrains)

## Current UI

The implemented frontend is a responsive equipment dashboard with inventory search, status/overdue filters, summary cards, forms, loading/error states, and delete confirmation. It does not yet include the public landing page, real login, hospital selector, role-aware navigation, beds/wards, or maintenance workflows. The current static “Admin User” label is presentation-only and is not an authenticated identity.

## Interaction principles

- Put the selected hospital and current workspace context near the page title once authentication and hospital selection exist.
- Keep summary counts linked to scoped records and provide clear empty/loading/error states.
- Use status text such as “Available” or “Not set,” not color alone.
- Keep dense equipment tables usable on narrow screens with responsive controls and visible focus.
- Do not show demo counts or hospital claims as real operational data.
