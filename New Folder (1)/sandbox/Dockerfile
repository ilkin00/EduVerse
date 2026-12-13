# Yalnızca kod çalıştırma için izole imaj. Ağ erişimi compose'ta 'internal' ağ ile kapatılır.
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends nodejs && rm -rf /var/lib/apt/lists/* \
    && python3 --version && node --version
WORKDIR /srv
COPY runner.py /srv/runner.py
# root olarak çalışır (her çalıştırmada benzersiz uid'e düşürmek için); capability'ler compose'ta sınırlanır
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 WORK_DIR=/work
EXPOSE 8080
CMD ["python3", "-B", "/srv/runner.py"]
