import fs from "fs/promises";

const text = (name: string) => {
    return `
services:
  ${name}-docker-proxy:
    image: tecnativa/docker-socket-proxy
    container_name: ${name}-docker-proxy
    restart: unless-stopped
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
    environment:
      CONTAINERS: 1
      POST: 1
      PING: 1
    networks:
      - ${name}
  ${name}-dev:
    image: bip/dev:latest
    build:
      dockerfile: Dockerfile
      context: .
      target: dev
    container_name: ${name}-dev
    restart: unless-stopped
    volumes:
      - ./data/app:/app
      - ./data/ssh/authorized_keys:/home/bip/.ssh/authorized_keys:ro
    networks:
      - ${name}
    depends_on:
      ${name}-postgres:
        condition: service_healthy
  ${name}-prod:
    build:
      dockerfile: Dockerfile
      context: .
      target: prod
    image: bip/prod:latest
    container_name: ${name}-prod
    restart: unless-stopped
    volumes:
      - ./data/app:/app
    networks:
      - ${name}
    depends_on:
      ${name}-postgres:
        condition: service_healthy
  ${name}-postgres:
    image: postgres:16
    container_name: ${name}-postgres
    restart: unless-stopped
    environment:
      - POSTGRES_USER=bip
      - POSTGRES_PASSWORD=Production_123
      - POSTGRES_DB=${name}
    volumes:
      - ./data/postgres:/var/lib/postgresql/data
    networks:
      - ${name}
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U bip -d ${name}']
      interval: 5s
      timeout: 5s
      retries: 5
  ${name}-frpc:
    image: snowdreamtech/frpc:latest
    container_name: ${name}-frpc
    restart: always
    volumes:
      - ./data/frpc/frpc.toml:/etc/frp/frpc.toml:ro
    networks:
      - ${name}
networks:
  ${name}:
    driver: bridge

    `
}

const generate = (name: string, env: "staging" | "prod", port: number) => {
    return `
#!/bin/bash

echo "Generating directory..."
mkdir -p data data/app data/postgres data/frpc data/ssh

echo "Generating authorized_keys..."
cat << EOF > data/ssh/authorized_keys
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIDfXPd7ab21qdKtKKdv2bLxIa9hEqq2oLLj7c3i/rN2f bip@bips-Air
EOF

echo "Generating frpc.toml..."
touch data/frpc/frpc.toml

echo "Generating frpc.toml content..."
cat > data/frpc/frpc.toml <<EOF
[common]
server_addr = "85.31.224.xxx"
server_port = 7000
transport.tcp_mux = true
transport.pool_count = 5
transport.tls.enable = true

auth_token = ""

[ssh-cld-dkr-${env}-${name}.wibudev.com]
type = tcp
local_ip = ${name}-dev
local_port = 22
remote_port = 51${port}

[postgres-cld-dkr-${env}-${name}.wibudev.com]
type = tcp
local_ip = ${name}-postgres
local_port = 5432
remote_port = 52${port}

[cld-dkr-${env}-${name}.wibudev.com]
type = http
local_ip = ${name}-prod
local_port = 3000
custom_domains = "cld-dkr-${env}-${name}.wibudev.com"
EOF
    `
}

async function compose(name: string, env: "staging" | "prod", port: number) {
    const composeFile = text(name);
    await fs.writeFile(`./compose.yml`, composeFile);
    Bun.spawnSync(["bash", "-c", generate(name, env, port)]);
    console.log("✅ Compose file generated");
}

export default compose

