# Third-party assets

All runtime assets are served from this directory. No external model or font requests are needed during a session.

- [YuNet, OpenCV Zoo](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet). The March 2023 ONNX face detector is distributed under the [MIT license](models/face_detection_yunet-LICENSE.txt). Copyright © 2020 Shiqi Yu.
- [Progressive Teacher, OpenCV Zoo](https://github.com/opencv/opencv_zoo/tree/main/models/facial_expression_recognition). MobileFaceNet expression model, July 2022. The repository credits Jing Jiang and Chengrui Wang. [Apache License 2.0](models/Apache-2.0.txt). The five reference landmarks and label order in the worker follow the OpenCV Zoo model interface.
- [DistilHuBERT SER](https://huggingface.co/adolon-ai/distilhubert-ser/tree/cdab74ee52bd65ef3a9116a9a6868e13042e0d5e) by adolon-ai. INT8 ONNX model built on ntu-spml/distilhubert and trained with CREMA-D. [Apache License 2.0](models/Apache-2.0.txt).
- [Whisper Tiny, multilingual](https://huggingface.co/openai/whisper-tiny) by OpenAI. The quantized ONNX encoder and merged decoder, vocabulary and generation configuration come from [ONNX Community revision ff41770](https://huggingface.co/onnx-community/whisper-tiny/tree/ff4177021cc41f7db950912b73ea4fdf7d01d8e7). See the [OpenAI Whisper repository](https://github.com/openai/whisper), [MIT license](models/whisper/LICENSE.txt) and the model card’s [Apache License 2.0](models/Apache-2.0.txt).
- [ONNX Runtime Web 1.22.0](https://github.com/microsoft/onnxruntime/tree/v1.22.0/js/web). Standalone browser files from [cdnjs](https://cdnjs.com/libraries/onnxruntime-web/1.22.0). Copyright © Microsoft Corporation. [MIT license](vendor/ORT-LICENSE.txt).
- [DM Sans](https://github.com/google/fonts/tree/main/ofl/dmsans). [SIL Open Font License 1.1](fonts/OFL.txt).

The original model files are unchanged. The relationship catalog and interpretations are Okimochi implementation choices.
