# Solution — Read the Request

Split the path. For `GET /matches/{id}`, load the store and return the match or **404**. For `POST /matches/{id}` with no extra segments, return **405**. Everything else **404**.
