# NeuroGate Studio

NeuroGate Studio is a complete offline neuroscience and artificial intelligence laboratory for the NeuroAI Hackathon theme, exploring the human mind through the tool of artificial intelligence. It connects membrane-level biophysics, spike-timing plasticity, spiking neural networks, and a conventional artificial neural network in one deterministic browser instrument.

The application is educational. Every waveform and spike train is synthetic, generated locally, and clearly labeled. It is not a medical device, not a clinical EEG product, and not a diagnostic tool.

## Run the application

No install step is required.

```bash
cd neurogate-studio
python3 -m http.server 8000
```

Open `http://localhost:8000` in a browser. The application also works as a static GitHub Pages site because every file is plain HTML, CSS, and JavaScript.

## Run the deterministic tests

```bash
cd neurogate-studio
node --test
```

There are no runtime dependencies, no development dependencies, no package install step, and no build step. The browser and Node import the exact same ES modules.

## Architecture

```text
index.html          application structure, safety boundary, accessibility landmarks
styles.css          dark and light scientific-instrument theme, responsive and print rules
app.js              browser state, SVG rendering, training orchestration, persistence, export
src/biophysics.js   Hodgkin-Huxley, Izhikevich, STDP, RK4 integration
src/neuroai.js      synthetic neural data, feature extraction, LIF-SNN, MLP-ANN, lesions
tests/neurogate.test.mjs
                    deterministic node:test suite covering physics, learning, energy, and hygiene
```

## Biophysical neuron models

### Hodgkin-Huxley

The conductance lab integrates the four classic state variables `V, m, h, n` with fixed-step fourth-order Runge-Kutta integration.

```text
Cm dV/dt = Iext - INa - IK - IL
INa = gNa m^3 h (V - ENa)
IK = gK n^4 (V - EK)
IL = gL (V - EL)
dm/dt = alpha_m(V)(1 - m) - beta_m(V)m
dh/dt = alpha_h(V)(1 - h) - beta_h(V)h
dn/dt = alpha_n(V)(1 - n) - beta_n(V)n
```

The implementation uses absolute millivolt units with `ENa = 55 mV`, `EK = -77 mV`, and `EL = -54.4 mV`. Sliders control injected current, sodium conductance, potassium conductance, leak conductance, and a Q10 temperature factor. Presets model healthy channels, partial TTX sodium block, partial TEA potassium block, and a hyperexcitable state.

The automated tests check resting potential near `-65 mV`, action potential peaks above `+20 mV`, hyperpolarization undershoot, spike elimination under the TTX preset, finite rate equations near singularities, and RK4 timestep convergence.

### Izhikevich cortical reduction

The cortical neuron bench integrates the two-equation reduction

```text
dv/dt = 0.04v^2 + 5v + 140 - u + I
du/dt = a(bv - u)
if v reaches 30, v is reset to c and u is increased by d
```

Five canonical parameter sets are included: Regular Spiking, Fast Spiking, Intrinsically Bursting, Chattering, and Low-Threshold Spiking. The interface compares rate and firing-pattern statistics across the regimes.

### Spike-timing-dependent plasticity

The STDP bench uses the causal pair window

```text
Delta w = A+ exp(-Delta t / tau+)    when Delta t > 0
Delta w = -A- exp(Delta t / tau-)    when Delta t < 0
```

where `Delta t = tpost - tpre`. Positive offsets therefore produce potentiation and negative offsets produce depression. The page shows both the exponential window and weight evolution across repeated pairings.

## Synthetic neural decoding dataset

The dataset is class-balanced and fully deterministic. It does not contain patient data. Four scientifically distinct teaching classes are generated at 128 Hz across four synthetic channels, with a paired 24-neuron spike train.

1. Alpha Rest, an 8-12 Hz calm rhythm.
2. Sleep Spindle, a 12-15 Hz waxing and waning burst.
3. Motor Imagery, 9-11 Hz mu desynchronization followed by beta rebound.
4. Rhythmic Spike-Wave, a high-amplitude synchronous 3-4 Hz pattern.

The decoder does not train directly on raw patient-like samples. It extracts ten interpretable features from the synthetic waveform and spike train, including relative band power, mu suppression, beta rebound, synchrony, mean spike rate, burst index, and channel asymmetry. This makes the decision pipeline inspectable by students.

## Models trained in the browser

### MLP-ANN

The conventional baseline is a feedforward multilayer perceptron with a 10-feature input, a 16-neuron ReLU hidden layer, and a 4-class softmax output. It is trained with full-batch backpropagation and cross-entropy loss.

### LIF-SNN

The spiking network uses leaky integrate-and-fire hidden neurons over 24 discrete simulation steps. Rate encoding uses a deterministic Bernoulli event stream whose event probability follows the normalized feature rate; latency encoding emits one early-or-late event per feature. Both encodings are exactly reproducible. Training uses deterministic cross-entropy optimization of the readout with a mean-field surrogate gradient through the spiking nonlinearity. This is an educational surrogate model rather than a claim of exact biological backpropagation.

## Energy accounting

The energy comparison is intentionally transparent and conservative.

```text
ANN dense MACs = input_size x hidden_size + hidden_size x output_size
ANN energy = dense MACs x 3.7 pJ
SNN SOPs = input spike events x hidden fanout + hidden spike events x output fanout
SNN energy = spike-triggered SOPs x 0.9 pJ
efficiency ratio = ANN pJ / SNN pJ
```

These are educational estimates, not measurements of a particular chip. The point is to make the computational difference visible. The ANN performs dense work every inference, while the spiking network performs synaptic work only when spike events occur.

## Noise and lesion experiments

The noise control regenerates the same seeded sample at a selected signal-to-noise ratio. The robustness plot evaluates both trained models across multiple SNR values without retraining.

The lesion sandbox silences a selected fraction of hidden neurons in both models. Random lesions use fixed seed 51 and are reproducible; the curve is one deterministic lesion ordering rather than a confidence interval. Top-active lesions rank neurons by mean activity on the training data. The spike raster, accuracy table, lesion curve, and feature-attribution bars update from the same lesion state.

## Persistence and reporting

Control settings are saved locally in `localStorage`. The bookmark action writes the complete control state into the URL hash and copies the bookmark when clipboard permission is available. The export action downloads a deterministic JSON lab report containing settings, physics measurements, accuracy, energy accounting, noise results, lesion results, the non-medical boundary, and the AI authorship disclosure.

## Honest AI disclosure

Devin SWE-2.1 in T3 Code generated the implementation, tests, documentation, and submission text under human direction. The project behavior is not left as an unsupported model claim. It is checked by the deterministic `node --test` suite and by live measurements visible in the browser.

## Safety and scientific limitations

NeuroGate Studio is a teaching instrument. The signals are synthetic. The feature extraction and network sizes are deliberately small so they can run offline in a browser. The energy constants are transparent estimates. The STDP and Izhikevich models are simplifications of biological complexity. None of the outputs should be interpreted as clinical evidence, diagnosis, or measurement of a real person.

## License

MIT. See `LICENSE`.
