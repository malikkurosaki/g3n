import path from "path";
import ora from "ora";

async function query({ question }: { question: string }) {
    const spinner = ora("Processing...").start();
    const response = await fetch(
        "https://cloud-aiflow.wibudev.com/api/v1/prediction/4da85628-c638-43d3-9491-4cd0a7e6b1b8",
        {
            headers: {
                Authorization: "Bearer v3WdPjn61bNDsEYCO5_LYPRs16ICKjpQE6lF60DjpNo",
                "Content-Type": "application/json"
            },
            method: "POST",
            body: JSON.stringify({ question })
        }
    );
    const result: { text: string } = await response.json() as { text: string };
    spinner.stop();
    return result.text;
}


async function code({ sourcePath }: { sourcePath: string }) {
    const file = Bun.file(sourcePath);
    const content = await file.text();
    const result = await query({
        question: content
    });

    const output = `${path.dirname(sourcePath)}/${path.basename(sourcePath, path.extname(sourcePath))}.md`;

    Bun.write(output, result);
    console.log(`✅ Code generated at ${output}`);

}

if (import.meta.main) {
    code({ sourcePath: "bin/g3n.ts" });
}

export default code;