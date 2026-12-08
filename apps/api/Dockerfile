FROM rust:1-bookworm AS build
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN cargo build --release

FROM debian:bookworm-slim
ARG STELLAR_CLI_VERSION=30.0.1
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl libdbus-1-3 \
    && curl -fsSL "https://github.com/stellar/stellar-cli/releases/download/v${STELLAR_CLI_VERSION}/stellar-cli-${STELLAR_CLI_VERSION}-x86_64-unknown-linux-gnu.tar.gz" \
       | tar -xz -C /usr/local/bin stellar \
    && apt-get purge -y curl && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/target/release/aret-api /usr/local/bin/aret-api
ENV PORT=8080
EXPOSE 8080
CMD ["aret-api"]
