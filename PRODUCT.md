# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: static HTML, CSS, and JavaScript ES modules with no runtime dependencies, because the brief requires a zero-build, fully offline browser application that also runs under node --test.

## Users

High school students ages 13 to 18, hackathon judges, and educators exploring neuroscience and artificial intelligence. They use the studio in a browser to manipulate neuron biophysics, compare spiking and artificial neural networks, and inspect measurable evidence rather than copy paste claims.

## Product Purpose

NeuroGate Studio is an interactive neuroscience and AI laboratory for the NeuroAI Hackathon theme of exploring the human mind through artificial intelligence. It exists to connect membrane-level biophysics, synaptic plasticity, spiking computation, and conventional deep learning in one transparent educational instrument. Success means a visitor can change a biological parameter, train both decoder families, lesion them, and explain what changed from the plots and metrics.

## Positioning

Unlike a static neuroscience explainer or a black-box machine learning demo, NeuroGate Studio exposes equations, deterministic synthetic data, training curves, spike rasters, confusion matrices, energy accounting, and lesion degradation side by side in one offline page.

## Operating Context

The application must work offline, on GitHub Pages or a local static server, with no external fonts, scripts, analytics, APIs, or patient data. It is an educational instrument only and must never present itself as a medical device or clinical EEG diagnostic tool.

## Capabilities and Constraints

Confirmed capabilities are Hodgkin-Huxley and Izhikevich simulation, STDP visualization, deterministic synthetic neural signal generation, browser training of an LIF spiking neural network and an MLP ANN, accuracy and confusion reporting, SOP and MAC energy accounting, noise robustness, lesion or ablation experiments, local persistence, URL state bookmarks, JSON export, keyboard access, theme toggle, and print-friendly reporting.

Confirmed constraints are zero runtime dependencies, zero external network calls, deterministic seeded behavior, shared browser and Node source files, synthetic educational waveforms only, visible AI authorship disclosure, and a prominent non-medical boundary.

## Brand Commitments

The product name is NeuroGate Studio. The visual brief is a clean responsive scientific-instrument interface with dark and light themes. The title stands alone without eyebrow text or a tagline.

## Evidence on Hand

All neural waveforms and spike trains are synthetic and generated locally. There are no real patient recordings, clinical claims, testimonials, users, or performance claims beyond measurements computed live by the application.

## Product Principles

1. Show the mechanism before explaining it.
2. Keep every claim measurable in the page.
3. Treat biological realism and model limitations as part of the lesson.
4. Preserve deterministic reproducibility.
5. Make the safety boundary visible without weakening the science.

## Accessibility & Inclusion

The interface requires keyboard operable controls, visible focus, ARIA live status updates, semantic landmarks, readable contrast, responsive layouts, and a print-friendly lab summary.
