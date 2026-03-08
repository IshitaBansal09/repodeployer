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



# ab jb ye ssari cheezein install ho jayegi, hm ek script ko run krege (main.sh, jo ek shell script hai), jaise hi ye docker container up and running ho, ye shell script run kr jaye 
# matlab jb bhi hmara container up and running hoga, ye main.sh automatically execute kr jayegi
ENTRYPOINT [ "/home/app/main.sh" ]
