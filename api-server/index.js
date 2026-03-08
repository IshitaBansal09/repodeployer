const express = require("express");
const {generateSlug} = require('random-word-slugs');
const {ECSClient, RunTaskCommand} = require('@aws-sdk/client-ecs')

const app = express();
const PORT = 9000;

const ecsClient = new ECSClient({
    region: 'ap-south-1',
    credentials: {
        accessKeyId: '',
        secretAccessKey: ''
    }
})

const config = {
    CLUSTER : 'arn:aws:ecs:ap-south-1:522579114427:cluster/builder-server-cluster',
    TASK : 'arn:aws:ecs:ap-south-1:522579114427:task-definition/builder-task'
}

app.use(express.json());

app.post('/project', async (req, res) => {
    const{gitURL} = req.body
    const projectSlug = generateSlug()
    // spin the container

    const command = new RunTaskCommand({
        cluster: config.CLUSTER,
        taskDefinition: config.TASK,
        launchType: "FARGATE",
        count: 1,
        networkConfiguration : {
            awsvpcConfiguration: {
                assignPublicIp : "ENABLED",
                subnets: ['subnet-01a07e5183c5b7f88', 'subnet-060df754fd082a48f', 'subnet-0d07f5e0a028e47d2'],
                securityGroups : ['sg-015e093c235fece02']
            }
        },
        overrides : {
            containerOverrides: [
                {
                    name : 'builder-image',
                    environment : [
                        {name : 'GIT_REPOSITORY_URL', value : gitURL},
                        {name : 'PROJECT_ID', value : projectSlug}
                    ]
                }
            ]
        }
    })

    await ecsClient.send(command);
    return res.json({status : 'queued', data : {projectSlug, url : `http://${projectSlug}.localhost:8000`}})
})

app.listen(PORT, () => {
    console.log(`API Server is listening on port ${PORT}`);
})