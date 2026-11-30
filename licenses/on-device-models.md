# On-device background remover (optional)

The Background remover can optionally run an AI model in the visitor's own browser. Nothing is uploaded: the model file is downloaded by the visitor's browser directly from its host and cached on their device. We do not host or redistribute the model.

- **BiRefNet Lite, WebGPU build** (`runes/birefnet-lite-webgpu` on Hugging Face), MIT License. Derived from BiRefNet_lite by Peng Zheng, Dehong Gao, Deng-Ping Fan, Li Liu, Jorma Laaksonen, Wanli Ouyang and Nicu Sebe ("Bilateral Reference for High-Resolution Dichotomous Image Segmentation", CAAI AI Research, 2024). See the upstream repositories for the full copyright notice and license text.
- **ONNX Runtime Web 1.27.0**, MIT License, Copyright (c) Microsoft Corporation. Loaded from the jsDelivr CDN when the visitor chooses the AI cut-out.

Models with licenses that do not allow this use (for example RMBG-1.4 and ISNet-ONNX) are deliberately not included.

These components are provided "as is", without warranty of any kind. Results may vary by image and device.

# Mambo Chatbot models (optional)

Mambo Chatbot can run AI models in the visitor's own browser. Files and messages are not uploaded: after the visitor agrees, their browser downloads a model directly from its host and caches it on their device. We do not host or redistribute the models or libraries.

- **Qwen3.5 2B and Qwen3.5 4B**, Apache License 2.0, by the Qwen team (`Qwen/Qwen3.5-2B` and `Qwen/Qwen3.5-4B` on Hugging Face). The browser builds are conversions published by the MLC project (`mlc-ai/Qwen3.5-2B-q4f16_1-MLC` and `mlc-ai/Qwen3.5-4B-q4f16_1-MLC`).
- **Whisper base and Whisper small**, by OpenAI (`openai/whisper-base` and `openai/whisper-small` on Hugging Face), listed there under the Apache License 2.0. The browser builds are ONNX conversions (`onnx-community/whisper-base_timestamped` and `onnx-community/whisper-small`).
- **WebLLM 0.2.89**, Apache License 2.0, by the MLC project. Loaded from the jsDelivr CDN. It also downloads each chat model's compiled WebGPU library from `mlc-ai/binary-mlc-llm-libs` on GitHub.
- **Transformers.js 4.3.2**, Apache License 2.0, by Hugging Face, with **ONNX Runtime Web**, MIT License, Copyright (c) Microsoft Corporation. Loaded from the jsDelivr CDN.
- **Sample recording** used by "Use/Create sample Data": an invented script read by a computer voice made with CMU Flite 2.2 (voices `rms` and `slt`), Copyright (c) Carnegie Mellon University, distributed under a permissive BSD-style license. Only the generated audio is included; Flite itself is not.

License texts: https://www.apache.org/licenses/LICENSE-2.0 and the upstream repositories.

These components are provided "as is", without warranty of any kind. Model answers and transcripts can be wrong.
