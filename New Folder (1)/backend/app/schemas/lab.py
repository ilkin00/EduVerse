from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ReagentIn(BaseModel):
    substance: str = Field(..., max_length=40)
    form: Optional[str] = Field(None, pattern="^(solution|solid|liquid|gas)$")
    volume_ml: Optional[float] = Field(None, gt=0, le=2000)
    concentration_m: Optional[float] = Field(None, gt=0, le=20)
    mass_g: Optional[float] = Field(None, gt=0, le=1000)
    moles: Optional[float] = Field(None, gt=0, le=10)


class MixRequest(BaseModel):
    reagents: List[ReagentIn] = Field(..., min_length=1, max_length=12)
    temperature_c: float = Field(25.0, ge=0, le=90)
    pressure_kpa: float = Field(101.325, ge=50, le=200)
    indicator: Optional[str] = Field(None, max_length=30)


class TitrantIn(BaseModel):
    substance: str = Field(..., max_length=40)
    concentration_m: float = Field(..., gt=0, le=20)


class AnalyteIn(TitrantIn):
    volume_ml: float = Field(..., ge=1, le=500)


class TitrationRequest(BaseModel):
    analyte: AnalyteIn
    titrant: TitrantIn
    indicator: Optional[str] = Field(None, max_length=30)
    points: int = Field(90, ge=20, le=200)
    observed_endpoint_ml: Optional[float] = Field(None, gt=0, le=1000)


class BalanceRequest(BaseModel):
    reactants: List[str] = Field(..., min_length=1, max_length=8)
    products: List[str] = Field(..., min_length=1, max_length=8)


class AmountIn(BaseModel):
    mol: Optional[float] = Field(None, gt=0)
    g: Optional[float] = Field(None, gt=0)


class StoichRequest(BaseModel):
    reactants: List[str] = Field(..., min_length=1, max_length=8)
    products: List[str] = Field(..., min_length=1, max_length=8)
    amounts: Dict[str, AmountIn]
    actual_yield_g: Optional[Dict[str, float]] = None


class DilutionRequest(BaseModel):
    c1: Optional[float] = Field(None, gt=0)
    v1: Optional[float] = Field(None, gt=0)
    c2: Optional[float] = Field(None, gt=0)
    v2: Optional[float] = Field(None, gt=0)


class SolutionPrepRequest(BaseModel):
    formula: str = Field(..., max_length=60)
    molarity: float = Field(..., gt=0, le=20)
    volume_ml: float = Field(..., gt=0, le=10000)


class FormulaRequest(BaseModel):
    formula: str = Field(..., max_length=60)


class ExperimentSave(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    kind: str = Field(..., pattern="^(mix|titration|flame|other)$")
    payload: Dict[str, Any]
    result: Optional[Dict[str, Any]] = None
    notes: Optional[str] = Field(None, max_length=5000)


class ExperimentUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    notes: Optional[str] = Field(None, max_length=5000)


class CodeRunRequest(BaseModel):
    language: str = Field(..., pattern="^(python|javascript)$")
    code: str = Field(..., min_length=1, max_length=20000)
    stdin: str = Field("", max_length=8000)
    timeout: float = Field(5.0, ge=1, le=5)


class CodeSubmitRequest(BaseModel):
    language: str = Field(..., pattern="^(python|javascript)$")
    code: str = Field(..., min_length=1, max_length=20000)
