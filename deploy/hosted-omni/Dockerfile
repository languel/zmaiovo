FROM curlimages/curl:8.17.0 AS weights
WORKDIR /tmp
RUN curl --fail --silent --show-error --location --retry 2 -o model.gguf https://huggingface.co/ggml-org/LFM3-Omni-2B-GGUF/resolve/2f70c31c9acef16540a7e194e9e70baf9ef33b9d/LFM3-Omni-2B-Q4_K_M.gguf && \
    curl --fail --silent --show-error --location --retry 2 -o mmproj.gguf https://huggingface.co/ggml-org/LFM3-Omni-2B-GGUF/resolve/2f70c31c9acef16540a7e194e9e70baf9ef33b9d/mmproj-LFM3-Omni-2B-Q8_0.gguf && \
    curl --fail --silent --show-error --location -o LICENSE https://huggingface.co/LiquidAI/LFM3-Omni-2B/raw/481be81f08f3a8f6bec402b3f413a8f07fa9f660/LICENSE

FROM ghcr.io/ggml-org/llama.cpp@sha256:e51aa1f83e8771333b8c7e0e774b886933141a5063dae6d7f90b85aaae79b2ee
COPY --from=weights /tmp/model.gguf /tmp/mmproj.gguf /tmp/LICENSE /models/
EXPOSE 8080
CMD ["--host","0.0.0.0","--port","8080","--model","/models/model.gguf","--mmproj","/models/mmproj.gguf","--alias","liquid-omni","--no-mmproj-offload","--n-gpu-layers","0","--threads","2","--threads-batch","2","--ctx-size","2048","--parallel","1","--reasoning","off","--no-reasoning-preserve"]
