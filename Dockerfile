# Blood toolchain only. The project folder is mounted at /work by build.ps1.
FROM ubuntu:24.04
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl clang lld \
 && rm -rf /var/lib/apt/lists/*
# Pinned: Blood has no backward compatibility before 1.0.
ARG BLOOD_VERSION=0.0.28
RUN curl -fsSL "https://raw.githubusercontent.com/anomalyco/blood/v${BLOOD_VERSION}/tools/install/install.sh" -o /tmp/install.sh \
 && sh /tmp/install.sh --version "${BLOOD_VERSION}" \
 && rm /tmp/install.sh
ENV PATH="/root/.blood/bin:${PATH}"
WORKDIR /work
