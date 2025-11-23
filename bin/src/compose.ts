import fs from "fs/promises";

const text = (name: string, env: "stg" | "prod") => {
  return `
services:
  ${name}-${env}-docker-proxy:
    image: tecnativa/docker-socket-proxy
    container_name: ${name}-${env}-docker-proxy
    restart: unless-stopped
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
    environment:
      CONTAINERS: 1
      POST: 1
      PING: 1
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
    networks:
      - ${name}-${env}

  ${name}-${env}-dev:
    image: bip/dev:latest
    build:
      dockerfile: Dockerfile
      context: .
      target: dev
    container_name: ${name}-${env}-dev
    restart: unless-stopped
    volumes:
      - ./data/app:/app
      - ./data/ssh/authorized_keys:/home/bip/.ssh/authorized_keys:ro
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
    networks:
      - ${name}-${env}
    depends_on:
      ${name}-${env}-postgres:
        condition: service_healthy

  ${name}-${env}-prod:
    build:
      dockerfile: Dockerfile
      context: .
      target: prod
    image: bip/prod:latest
    container_name: ${name}-${env}-prod
    restart: unless-stopped
    volumes:
      - ./data/app:/app
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
    networks:
      - ${name}-${env}
    depends_on:
      ${name}-${env}-postgres:
        condition: service_healthy

  ${name}-${env}-postgres:
    image: postgres:16
    container_name: ${name}-${env}-postgres
    restart: unless-stopped
    environment:
      - POSTGRES_USER=bip
      - POSTGRES_PASSWORD=Production_123
      - POSTGRES_DB=${name}
    volumes:
      - ./data/postgres:/var/lib/postgresql/data
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
    networks:
      - ${name}-${env}
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U bip -d ${name}']
      interval: 5s
      timeout: 5s
      retries: 5

  ${name}-${env}-frpc:
    image: snowdreamtech/frpc:latest
    container_name: ${name}-${env}-frpc
    restart: always
    volumes:
      - ./data/frpc/frpc.toml:/etc/frp/frpc.toml:ro
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
    networks:
      - ${name}-${env}

networks:
  ${name}-${env}:
    driver: bridge
`;
};

const generate = (name: string, env: "stg" | "prod", port: string) => {
  return `
#!/bin/bash

echo "Generating directory..."
mkdir -p data data/app data/postgres data/frpc data/ssh

echo "Generating authorized_keys..."
cat > data/ssh/authorized_keys <<EOF
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIDfXPd7ab21qdKtKKdv2bLxIa9hEqq2oLLj7c3i/rN2f bip@bips-Air
EOF

echo "Generating frpc.toml..."
cat > data/frpc/frpc.toml <<EOF
[common]
server_addr = "85.31.224.xxx"
server_port = 7000
transport.tcp_mux = true
transport.pool_count = 5
transport.tls.enable = true
auth_token = ""

[ssh-cld-dkr-${name}-${env}]
type = tcp
local_ip = ${name}-${env}-dev
local_port = 22
remote_port = 51${port}

[postgres-cld-dkr-${name}-${env}]
type = tcp
local_ip = ${name}-${env}-postgres
local_port = 5432
remote_port = 52${port}

[cld-dkr-${name}-${env}]
type = http
local_ip = ${name}-${env}-prod
local_port = 3000
custom_domains = "cld-dkr-${name}-${env}.wibudev.com"
EOF
  `;
};

async function compose(name: string, env: "stg" | "prod", port: string) {
  const composeFile = text(name, env);
  await fs.writeFile(`./compose.yml`, composeFile);
  Bun.spawnSync(["bash", "-c", generate(name, env, port)]);
  console.log("✅ Compose & frpc config generated");
}

export default compose;
