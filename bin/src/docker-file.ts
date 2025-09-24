import fs from "fs/promises";
import path from "path";

const dockerfile = Bun.file(path.join(__dirname, "./assets/Dockerfile"));
const deployFile = Bun.file(path.join(__dirname, "./assets/deploy"));

async function generateDockerfile() {
    const dockerfileText = await dockerfile.text();
    const deployText = await deployFile.text();
    
    await fs.writeFile("./Dockerfile", dockerfileText);
    await fs.writeFile("./deploy", deployText);
}

export default generateDockerfile;

    