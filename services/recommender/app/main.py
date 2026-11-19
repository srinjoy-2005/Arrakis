"""Recommender service boundary while its persistent model is rebuilt."""

from fastapi import FastAPI, HTTPException

app = FastAPI(title="Arrakis Recommender Service", version="0.2.0")


@app.get("/healthz")
def healthz():
    raise HTTPException(status_code=503, detail="recommender_not_implemented")


@app.get("/feed/home")
@app.get("/feed/global")
@app.get("/feed/debug")
@app.get("/suggestions/users")
def unavailable_read():
    raise HTTPException(status_code=503, detail="recommender_not_implemented")


@app.post("/follow/{user_id}")
@app.delete("/follow/{user_id}")
@app.post("/events")
@app.post("/telemetry")
def unavailable_write(user_id: str | None = None):
    raise HTTPException(status_code=503, detail="recommender_not_implemented")
