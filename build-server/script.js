const { exec } = require("child_process");
const path = require("path");
const fs = require("fs");
const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");
const mime = require("mime-types");


const s3Client = new S3Client({
    region: 'ap-south-1',
    credentials: {
        accessKeyId: '',
        secretAccessKey: ''
    }
})


const PROJECT_ID = process.env.PROJECT_ID;

async function init() {
    console.log("Executing script.js");
    const outDirPath = path.join(__dirname, "output");

    const p = exec(`cd ${outDirPath} && npm install && npm run build`);

    p.stdout.on("data", function (data) {
        console.log(data.toString());
    });

    p.stdout.on("error", function (data) {
        console.log("Error", data.toString());

    });

    p.on("close", async function () {
        console.log("Build Complete");
        const distFolderPath = path.join(__dirname, "output", "dist");
        const distFolderContents = fs.readdirSync(distFolderPath, {
            recursive: true,
        });

        
        for (const file of distFolderContents) {
            const filePath = path.join(distFolderPath, file);
            if (fs.lstatSync(filePath).isDirectory()) continue;

            console.log("Uploading", filePath);

            const command = new PutObjectCommand({
                Bucket: 'repo-deployer',
                Key: `__outputs/${PROJECT_ID}/${file}`,  // key means, kis path pr store krna hai in s3
                Body: fs.createReadStream(filePath),  // body means, actual content
                ContentType: mime.lookup(filePath)   // as user code is dyanamic, contentType needss to be evaluated dyanamically using package mime types
            })

            await s3Client.send(command);
            console.log("Uploaded", filePath);
        }

        console.log("Done...");
    });
}

init();