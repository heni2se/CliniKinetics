"""
FastAPI Backend for PK Drug Dosage Modeling & Schedule Optimization.
"""

from typing import Literal
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from drugs_db import DRUGS_DB, to_public_drug_metadata
from pk_engine import run_simulation

app = FastAPI(
    title="CliniKinetics PK Modeling API",
    version="2.0.0",
    description="Educational 1-compartment closed-form PK simulation and discrete dosage schedule optimization engine.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class SimulationRequestSchema(BaseModel):
    drug_id: str
    selected_strength_mg: float = Field(..., gt=0)
    patient_weight_kg: float = Field(
        ...,
        ge=30,
        le=200,
        description="Patient weight (30–200 kg for PK covariate scaling).",
    )
    wake_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    bed_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    optimization_mode: Literal[
        "auto_calculate_optimal_dose",
        "simulate_selected_strength",
    ]


@app.get("/api/health")
def health_check():
    return {"status": "ok"}


@app.get("/api/drugs")
def list_drugs():
    return [to_public_drug_metadata(d) for d in DRUGS_DB.values()]


@app.post("/api/simulate")
def simulate_pk(request: SimulationRequestSchema):
    try:
        return run_simulation(request.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
