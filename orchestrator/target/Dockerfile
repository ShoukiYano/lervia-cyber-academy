FROM alpine:3.20

RUN apk add --no-cache openssh-server busybox-extras bash shadow curl sudo nmap iproute2 \
  && ssh-keygen -A \
  && adduser -D -s /bin/bash student \
  && echo "student:study1234" | chpasswd \
  && mkdir -p /var/www/html /opt/scripts /srv/share /var/log /etc/sudoers.d /home/student \
  && sed -i 's/#PasswordAuthentication yes/PasswordAuthentication yes/' /etc/ssh/sshd_config \
  && sed -i 's/#PermitRootLogin prohibit-password/PermitRootLogin no/' /etc/ssh/sshd_config

COPY entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

EXPOSE 22 80
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
