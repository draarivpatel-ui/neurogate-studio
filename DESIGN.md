---
name: NeuroGate Studio
description: Offline scientific instrument design system for interactive neuroscience and AI evidence.
colors:
  graphite-page: "#0d1214"
  graphite-panel: "#151c20"
  graphite-panel-raised: "#1b252a"
  graphite-ink: "#edf5f2"
  graphite-muted: "#9fb3ad"
  graphite-line: "#314249"
  paper-page: "#f4f2eb"
  paper-panel: "#fffdf8"
  paper-ink: "#17211f"
  paper-muted: "#5f6f6a"
  signal-cyan: "#47d5c5"
  signal-cyan-strong: "#8ae9dc"
  signal-cyan-print: "#007d73"
  synapse-blue: "#9db8ff"
  synapse-blue-print: "#4f67c8"
  lesion-amber: "#e8bc52"
  lesion-amber-print: "#8a5f00"
  convergence-green: "#6ed79b"
  convergence-green-print: "#23774b"
  risk-red: "#ef7676"
  risk-red-print: "#b73535"
typography:
  display:
    fontFamily: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "clamp(1.75rem, 2.4vw, 2.5rem)"
    fontWeight: 780
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  headline:
    fontFamily: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "clamp(1.32rem, 1.7vw, 1.72rem)"
    fontWeight: 760
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  title:
    fontFamily: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "1rem"
    fontWeight: 730
    lineHeight: 1.08
    letterSpacing: "-0.012em"
  body:
    fontFamily: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  label:
    fontFamily: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "0.8rem"
    fontWeight: 760
    lineHeight: 1.35
    letterSpacing: "0em"
rounded:
  control: "10px"
  panel: "14px"
  pill: "999px"
spacing:
  compact: "6px"
  inset: "12px"
  group: "16px"
  section: "28px"
  page: "32px"
components:
  button-primary:
    backgroundColor: "{colors.signal-cyan}"
    textColor: "{colors.graphite-page}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
    height: "38px"
  button-primary-hover:
    backgroundColor: "{colors.signal-cyan-strong}"
    textColor: "{colors.graphite-page}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
    height: "38px"
  button-secondary:
    backgroundColor: "{colors.graphite-panel}"
    textColor: "{colors.graphite-ink}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
    height: "38px"
  instrument-panel:
    backgroundColor: "{colors.graphite-panel}"
    textColor: "{colors.graphite-ink}"
    rounded: "{rounded.panel}"
    padding: "16px"
  input-field:
    backgroundColor: "{colors.graphite-panel-raised}"
    textColor: "{colors.graphite-ink}"
    rounded: "{rounded.control}"
    padding: "8px 10px"
    height: "40px"
  nav-link:
    textColor: "{colors.graphite-muted}"
    rounded: "{rounded.pill}"
    padding: "7px 11px"
---

# Design System: NeuroGate Studio

## Overview

**Creative North Star: "The Laboratory Notebook"**

NeuroGate Studio treats neuroscience evidence as something a student can measure, perturb, and reconcile. The interface is a grid-ruled laboratory notebook translated into a precise instrument shell. It is dense because the product is a bench, not a brochure, but every dense region has a measurable job: trace, control, readout, comparison, or report.

The system is restrained rather than decorative. Graphite and paper neutrals carry the structure, cyan marks live signal and focus, blue separates the conventional ANN, amber warns that a lesion or safety boundary needs attention, and green marks convergence. The title stands alone. Scientific evidence, not a marketing tagline, explains the product.

**Key Characteristics:**
- Evidence-first bench layouts with controls, live plots, and measurements visible as one system.
- A 28px ruled measurement grid behind the work surface.
- Dual graphite and paper themes with the same semantic color roles.
- Compact system typography, balanced headings, and tabular numerals for measurements.
- Hairline borders, gentle radii, and low ambient shadows instead of ornamental depth.

## Colors

The palette is a two-theme scientific instrument palette: dark graphite for sustained laboratory reading and warm paper for print-like inspection, with semantic accents preserved across both.

### Primary
- **Signal Cyan** (`#47d5c5` dark, `#007d73` light): live membrane traces, active controls, SNN series, focus-adjacent states, and the guided demo button. Cyan means the signal or control is active.
- **Signal Cyan Strong** (`#8ae9dc` dark): primary hover and high-emphasis focus support in the dark theme.

### Secondary
- **Synapse Blue** (`#9db8ff` dark, `#4f67c8` light): MLP-ANN series, progress, confusion and comparison cues that must remain distinct from the SNN.

### Tertiary
- **Lesion Amber** (`#e8bc52` dark, `#8a5f00` light): lesion state, spike markers, safety boundaries, and cautionary experimental affordances.
- **Convergence Green** (`#6ed79b` dark, `#23774b` light): successful convergence and positive training evidence.
- **Risk Red** (`#ef7676` dark, `#b73535` light): destructive or invalid states. It is rare because the current product has no destructive experiment action.

### Neutral
- **Graphite Page** (`#0d1214`): default dark application ground.
- **Graphite Panel** (`#151c20`): primary dark instrument surface.
- **Graphite Panel Raised** (`#1b252a`): inset control and input surface in the dark theme.
- **Graphite Ink** (`#edf5f2`): primary dark-theme text.
- **Graphite Muted** (`#9fb3ad`): secondary dark-theme labels, axis text, and explanatory copy.
- **Graphite Line** (`#314249`): dark hairline borders and measurement separators.
- **Paper Page** (`#f4f2eb`): light application ground with a warm notebook cast.
- **Paper Panel** (`#fffdf8`): primary light instrument surface.
- **Paper Ink** (`#17211f`): primary light-theme text.
- **Paper Muted** (`#5f6f6a`): secondary light-theme labels and axis text.

### Named Rules
**The Signal Only Rule.** Cyan is reserved for active signal, selected state, focus-adjacent emphasis, and the primary action. It is not a general decoration color.

**The Amber Means Perturbation Rule.** Amber appears only where the visitor is being warned or is damaging the model through a lesion. It must not become a generic highlight.

**The Two-Ink Rule.** Text is never pure black or pure white. Graphite ink and paper ink keep the notebook surface softer while preserving contrast.

## Typography

**Display Font:** system sans (`ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`)
**Body Font:** the same system sans stack
**Label/Mono Font:** the same system sans stack with tabular numeric features for measurements

**Character:** Familiar, compact, and exact. The product deliberately avoids a costume-like technical font because controls must feel native and the offline constraint prohibits external font services. Character comes from weight, measure, numerical precision, and spacing rather than from a novelty face.

### Hierarchy
- **Display** (780, clamp(1.75rem, 2.4vw, 2.5rem), 1.08): the product title only. It stands alone without an eyebrow or tagline.
- **Headline** (760, clamp(1.32rem, 1.7vw, 1.72rem), 1.08): major benches such as the biophysics lab, decoder, and report.
- **Title** (730, 1rem, 1.08): instrument panel titles and measurement groups.
- **Body** (400, 1rem, 1.5): explanatory and safety copy, held to a narrow readable measure in report prose.
- **Label** (760, about 0.8rem, 1.35): control labels, table headers, axis text, and measurement captions. Axis text stays at least 12px in the shipped plots.

### Named Rules
**The Measurement Numerals Rule.** Measurements, confusion matrices, metrics, and plot axes use tabular numerals so changing values do not jitter.

**The No Announcement Rule.** A heading never carries an eyebrow, kicker, section number, or tagline. The heading and the evidence beside it do the work.

## Layout

The page is a single continuous laboratory bench inside a shell capped at 1560px with 16px page gutters on desktop and 10px gutters on small screens. The body carries a 28px square measurement grid. Sections use hairline separators and generous vertical air so the dense instruments do not collapse into one another.

The biophysics and decoder benches use three columns on wide screens: controls at left, evidence in the center, and live readouts at right. At 1180px the readout moves full width below the bench. At 820px everything becomes one column and the evidence column moves before the controls so the first mobile viewport still shows a live trace rather than a wall of configuration.

Plots are fluid SVG instruments. Their containers are allowed to shrink in grid tracks, their internal graphics are clipped to the SVG viewport, and resize events re-render them instead of leaving cropped or overlapping labels. Empty states keep the same panel geometry so training does not make the page jump.

## Elevation & Depth

Depth is mostly structural. Hairline borders, tonal surface steps, and the underlying measurement grid separate instruments. Shadows are low, diffuse, and ambient; they never create a hard offset block or a glass effect.

### Shadow Vocabulary
- **Instrument ambient** (`box-shadow: 0 14px 38px rgba(0, 0, 0, 0.28)` dark, `0 12px 34px rgba(35, 43, 40, 0.11)` light): large panels and control surfaces that need to sit above the ruled ground.

### Named Rules
**The Border First Rule.** A panel earns separation from its border and surface tone first. Shadow is support, never the sole container.

## Shapes

Corners are gently curved instrument edges. Controls use a 10px radius, panels use 14px, and navigation pills use a fully rounded 999px shape. Large decorative clipping, organic masks, and geometric cutouts are absent because the material is measured data, not collage.

Borders are one-pixel hairlines. Focus rings are 3px solid outlines with a visible offset. Slider thumbs are circular and compact, with the track fill showing the current value without hiding the measurement label.

## Components

### Buttons
- **Shape:** gently curved control edge (10px radius).
- **Primary:** signal cyan ground with graphite ink in dark mode or white ink in light mode, compact padding (8px 12px), and a minimum 38px height. Only the guided demo button is primary, and it is larger (48px minimum height).
- **Hover / Focus:** hover lifts by 1px and strengthens the cyan ground or border. Focus uses the standard 3px ring.
- **Secondary:** tonal panel ground with a hairline border. Disabled state reduces opacity and removes the affordance without hiding the control.

### Instrument Panels
- **Corner Style:** gently curved panel edge (14px radius).
- **Background:** graphite or paper panel color over the ruled page ground.
- **Shadow Strategy:** border first, ambient shadow second.
- **Border:** one-pixel neutral line.
- **Internal Padding:** compact instrument padding, usually 12px to 16px.

### Inputs / Fields
- **Style:** raised tonal ground, hairline border, 10px radius, and familiar native control behavior.
- **Focus:** cyan-family border plus the visible focus ring.
- **Error / Disabled:** no red error state is currently used. Disabled controls lower opacity and keep their labels readable.

### Navigation
- **Style:** pill-shaped text links with muted ink, no persistent underline, and a tonal hover surface.
- **Mobile treatment:** the navigation wraps below the title and action group rather than collapsing behind a menu because there are only three destinations.

### Measurement Lists and Tables
- **Style:** hairline row separators, compact labels, strong tabular values, and no zebra striping.
- **Behavior:** values right-align where comparison matters. Long status copy wraps instead of forcing horizontal overflow.

### Scientific Plots
- **Style:** inline SVG with dotted gridlines, muted axes, compact legends, and semantic series colors.
- **Behavior:** plots measure their containers and re-render on resize. Axis domains expand to include rounded ticks instead of letting labels escape the plotting area.

### Boundary Notice
- **Style:** one compact line of muted text with an amber label beside the guided demo button, visible without interaction. The longer statement sits in the lab report.
- **Behavior:** it is a permanent safety instrument, not a dismissible banner.

## Do's and Don'ts

### Do:
- **Do** keep the measurement grid visible but quieter than the data.
- **Do** use cyan for live signal and active state, blue for ANN comparison, amber for warning or lesion state, and green for convergence.
- **Do** preserve the evidence-first mobile order.
- **Do** keep plot labels inside the measured SVG viewport.
- **Do** use tabular numerals for values that update.
- **Do** keep both themes semantically identical.

### Don't:
- **Don't** add an eyebrow, kicker, section number, or tagline around the product title.
- **Don't** introduce external fonts, icon fonts, analytics, or network-loaded decoration.
- **Don't** use hard offset shadows, glass panels, gradient text, or decorative blur.
- **Don't** turn warning amber into a general accent.
- **Don't** nest decorative cards inside instrument panels.
- **Don't** let prose or plot content create horizontal page overflow at mobile widths.
