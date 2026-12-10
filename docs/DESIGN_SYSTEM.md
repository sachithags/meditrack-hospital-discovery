# MediTrack Design System

## Brand foundations

- Product: MediTrack — Hospital Operations and Resource Management Platform.
- Deep teal `#123B4A`, primary teal `#147D78`, light mint `#E9F4F2`, background `#F5F7FA`, white surfaces, charcoal text, amber warnings, and accessible semantic success/error colors.
- Use a readable Inter-first system font stack, tabular numerals for operational counts, and a consistent heading scale.
- Use semantic design tokens for color, type, spacing, radii, shadows, and focus state. Use text and icon labels as well as color for statuses.

## Interaction standards

- Visible keyboard focus and semantic labels on all controls.
- Prefer concise operational tables, clear filters, and restrained data visualizations.
- Show loading, empty, error, and retry states for data-backed views.
- Keep search, filters, navigation, and dialogs usable on touch screens and at narrow widths.
- Respect reduced-motion settings and maintain readable contrast.
- Never display fabricated hospital identities, staff, equipment, beds, or operational counts as real data.

## Inspiration reviewed

- NHS Service Manual: [design system](https://service-manual.nhs.uk/design-system), [colour](https://service-manual.nhs.uk/design-system/styles/colour), and [typography](https://service-manual.nhs.uk/design-system/styles/typography).
- Material Design 3: [design system](https://m3.material.io/).
- Hospital operations hierarchy: [Mediso dashboard case study](https://maniruzzamanjubayer.com/case-studies/mediso-hospital-dashboard).

These references inform accessibility, semantic tokens, and information hierarchy. MediTrack uses its own product structure, copy, and styling.

## Current implementation

`frontend/app/globals.css` defines the initial color, typography, spacing, radius, shadow, and focus tokens. Keyboard focus and reduced-motion handling are implemented. Inter is currently a preferred system font name with OS fallbacks; no font asset is bundled yet. The existing dashboard has not yet had a full browser/device accessibility review.
