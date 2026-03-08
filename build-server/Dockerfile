FROM ubuntu:focal  
# OS and its version

# ye ubuntu ke ander ke packages ko update karega
RUN apt-get update  
# curl ek cli(command line interface) tool ya package hai, jiski zrurat hmein pdti hai kisi bhi trh ki api call krne ke liye  
RUN apt-get install -y curl   
# ab docker container ke ander node js ko install krna pdega, tbhi toh ye mere docker containers ko build kr payega 

RUN curl -sL https://deb.nodesource.com/setup_20.x | bash -
RUN apt-get upgrade -y
RUN apt-get install -y nodejs
# uper wali line tk node js install kiya
# ab neeche git ko bhi install kr rhe , tbhi git ke sath interact kr payege agr containers ke ander git install hoga 

RUN apt-get install git -y
# git -> command line tool of github 

WORKDIR /home/app

COPY main.sh main.sh
COPY script.js script.js
COPY package*.json .

RUN npm install

#executable permission dena hai hmain main.sh ko, tbhi toh ye script run kr payega
RUN chmod +x main.sh    
RUN chmod +x script.js


# ab jb ye ssari cheezein install ho jayegi, hm ek script ko run krege (main.sh, jo ek shell script hai), jaise hi ye docker container up and running ho, ye shell script run kr jaye 
# matlab jb bhi hmara container up and running hoga, ye main.sh automatically execute kr jayegi
ENTRYPOINT [ "/home/app/main.sh" ]

# hmne ye jo Dockerfile bnai h isko docker image bolte hai, or ab hm isko AWS ECR(Elastic container registry) pr push krna chahte hai, taki hm apne docker container ko AWS pr run kr paye, toh AWS ECR pr push krne ke liye hmein is Dockerfile ki ek docker image bnani pdegi, or uske baad us image ko AWS ECR pr push krna pdega, toh docker image banane ke liye hmein terminal pr jaake ye command run krna
# AWS ECR => ek tarah ka github hai, for images 