#!/bin/bash

# export kr rhe hai ek environment variable, jis se hmein ye git repository url variable ki value milegi
export GIT_REPOSITORY_URL="$GIT_REPOSITORY_URL"

# ab user mujhe jo bhi git ka url dega, mujhe usey clone krna hai, ek separate folder mein, named output
git clone "$GIT_REPOSITORY_URL" /home/app/output

# code clone ho jane ke baad hm execute krege script.js file ko , jo build krne ka and s3 mein puch krne ka kaam kregi
exec node script.js