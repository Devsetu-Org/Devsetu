FROM python:3.12-slim

ARG APP_VERSION=v1.0
ENV APP_VERSION=${APP_VERSION}

WORKDIR /app

COPY requirements.txt .
COPY wheels/ /tmp/wheels/
RUN pip install --no-cache-dir --no-index --find-links=/tmp/wheels -r requirements.txt \
    && rm -rf /tmp/wheels

COPY app.py .

EXPOSE 8000

USER nobody

CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]
