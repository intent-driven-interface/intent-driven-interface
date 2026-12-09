# Explorer color guide

- Use only the black–white scale: no hues or brand colors, including for errors.
- Declare every color once as an `--idi-explorer-*` token on the root with `light-dark()`; rules reference only tokens.
- Keep text at 4.5:1 and borders, focus rings, and icons at 3:1 against their background in both schemes. Disabled controls are exempt.

## Neutral tokens

Use `field`, `surface`, `emphasis`, `border`, `text`, `muted`, and `placeholder` for structure and static content, never to mark something actionable.

## Primary fade

Derive every step from `primary` (black in light, white in dark) with `color-mix()`. Use the fade only on elements the user can click, type into, or focus; give stronger engagement a stronger step:

| Token              | Strength | Use                                                 |
| ------------------ | -------- | --------------------------------------------------- |
| `primary-hover`    | 8% wash  | Hover background                                    |
| `primary-selected` | 14% wash | Selected or current item background                 |
| `primary-control`  | 55%      | Resting control border                              |
| `primary`          | 100%     | Actionable text and icons, pressed fill, focus ring |

Drop disabled controls back to neutral: `placeholder` text, `border` outline.

## States

- Error: `error` token with a dashed border, always paired with a text message.
- Focus: 2px `primary` outline, 2px offset.
- Read-only: `muted` text on an `emphasis` fill.
