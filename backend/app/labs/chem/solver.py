"""Sulu çözelti türleme çözücüsü (mini-PHREEQC): kütle etkisi + kütle denkliği + yük denkliği + katı faz (Ksp).
Saf Python. Bilinmeyenler: ln(serbest bileşen derişimi) ve katı mol/L. Davies aktivite düzeltmesi dışa döngüyle uygulanır."""
import math
from typing import Dict, List, Optional, Tuple
from app.labs.chem.data import ZC, SPECIES, SOLIDS, KW

LN10 = math.log(10.0)
H = 'H^+'

class SolverError(RuntimeError):
    pass

def _gamma(z: int, I: float) -> float:
    if z == 0: return 1.0
    I = min(max(I, 0.0), 0.7)          # Davies yalnızca I ≲ 0.5-0.7 M için geçerlidir
    s = math.sqrt(I)
    return 10 ** (-0.509 * z * z * (s / (1 + s) - 0.3 * I))

def _gauss(A: List[List[float]], b: List[float]) -> List[float]:
    n = len(b); M = [row[:] + [b[i]] for i, row in enumerate(A)]
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(M[r][c]))
        if abs(M[p][c]) < 1e-300: raise SolverError('singular')
        M[c], M[p] = M[p], M[c]
        piv = M[c][c]
        for r in range(c + 1, n):
            f = M[r][c] / piv
            if f:
                for k in range(c, n + 1): M[r][k] -= f * M[c][k]
    x = [0.0] * n
    for r in range(n - 1, -1, -1):
        x[r] = (M[r][n] - sum(M[r][k] * x[k] for k in range(r + 1, n))) / M[r][r]
    return x

class Solution:
    def __init__(self):
        self.free: Dict[str, float] = {}      # serbest bileşen derişimi (M)
        self.conc: Dict[str, float] = {}      # tüm türler (M) (bileşenler dahil)
        self.solids: Dict[str, float] = {}    # katı: mol
        self.pH = 7.0
        self.ionic_strength = 0.0
        self.co2_gas_mol = 0.0
        self.converged = True

class _System:
    def __init__(self, comps: List[str], species: List[str], solids: List[str], solid_defs: Dict[str, dict],
                 Tc: Dict[str, float], gam: Dict[str, float], fixed_h2co3: Optional[float]):
        self.comps = comps; self.idx = {c: i for i, c in enumerate(comps)}
        self.species = species; self.solids_all = solids; self.sdefs = solid_defs
        self.Tc = Tc; self.fixed_h2co3 = fixed_h2co3
        self.gam = gam
        # etkin log K (derişim cinsinden)
        self.sp_logk: Dict[str, float] = {}
        self.sp_z: Dict[str, int] = {}
        for s in species:
            cf, lk = SPECIES[s]; z = sum(ZC[k] * n for k, n in cf.items()); self.sp_z[s] = z
            lg = lambda k: math.log10(gam[k])
            self.sp_logk[s] = lk + sum(n * lg(k) for k, n in cf.items()) - self.log_gamma_z(z)
        self.sol_logk: Dict[str, float] = {}
        for p in solids:
            d = solid_defs[p]
            self.sol_logk[p] = d['logk'] - sum(n * math.log10(gam[k]) for k, n in d['comps'].items())
    def log_gamma_z(self, z): return math.log10(self.gam['__z__'][z]) if z in self.gam['__z__'] else 0.0

def _gam_table(comps, I):
    g = {c: _gamma(ZC[c], I) for c in comps}
    g['__z__'] = {z: _gamma(z, I) for z in range(-4, 5)}
    return g

def _newton(sys_: _System, u0: Dict[str, float], w0: Dict[str, float], active: List[str], maxit=200):
    comps = sys_.comps; n = len(comps); P = len(active)
    u = [u0[c] for c in comps]; w = [w0[p] for p in active]
    hi = sys_.idx[H]
    co3 = sys_.idx.get('CO3^2-') if sys_.fixed_h2co3 is not None else None
    ln_fix = math.log(sys_.fixed_h2co3) if co3 is not None else 0.0
    def species_conc(u):
        out = {}
        for s in sys_.species:
            cf, _ = SPECIES[s]
            e = sys_.sp_logk[s] * LN10 + sum(nu * u[sys_.idx[k]] for k, nu in cf.items())
            out[s] = math.exp(max(min(e, 600), -690))
        return out
    scale = [max(sys_.Tc.get(c, 0.0), 1e-9) for c in comps]
    def resid(u, w):
        C = species_conc(u)
        x = [math.exp(max(min(v, 600), -690)) for v in u]
        F = [0.0] * (n + P)
        for i, c in enumerate(comps):
            if i == hi: continue
            if i == co3:
                F[i] = (u[i] + 2 * u[hi] + (SPECIES['H2CO3'][1] + math.log10(sys_.gam['CO3^2-']) + 2 * math.log10(sys_.gam[H])) * LN10 - ln_fix)
                continue
            tot = x[i] + sum(SPECIES[s][0].get(c, 0) * C[s] for s in sys_.species)
            tot += sum(sys_.sdefs[p]['comps'].get(c, 0) * w[j] for j, p in enumerate(active))
            F[i] = (tot - sys_.Tc[c]) / scale[i]
        q = sum(ZC[c] * x[i] for i, c in enumerate(comps)) + sum(sys_.sp_z[s] * C[s] for s in sys_.species)
        qs = sum(abs(ZC[c]) * x[i] for i, c in enumerate(comps)) + sum(abs(sys_.sp_z[s]) * C[s] for s in sys_.species)
        F[hi] = q / max(qs, 1e-12)
        for j, p in enumerate(active):
            F[n + j] = sum(nu * u[sys_.idx[k]] for k, nu in sys_.sdefs[p]['comps'].items()) - sys_.sol_logk[p] * LN10
        return F, C, x
    def norm(F): return max(abs(v) for v in F) if F else 0.0
    F, C, x = resid(u, w); nf = norm(F)
    for it in range(maxit):
        if nf < 1e-11: return u, w, C, x, True
        # Jacobian
        J = [[0.0] * (n + P) for _ in range(n + P)]
        for i, c in enumerate(comps):
            if i == hi:
                continue
            if i == co3:
                J[i][i] = 1.0; J[i][hi] = 2.0; continue
            J[i][i] += x[i] / scale[i]
            for s in sys_.species:
                cf = SPECIES[s][0]
                if c in cf:
                    for k, nu in cf.items():
                        J[i][sys_.idx[k]] += cf[c] * nu * C[s] / scale[i]
            for j, p in enumerate(active):
                nuc = sys_.sdefs[p]['comps'].get(c, 0)
                if nuc: J[i][n + j] += nuc / scale[i]
        qs = sum(abs(ZC[c]) * x[i] for i, c in enumerate(comps)) + sum(abs(sys_.sp_z[s]) * C[s] for s in sys_.species)
        qs = max(qs, 1e-12)
        for i, c in enumerate(comps): J[hi][i] += ZC[c] * x[i] / qs
        for s in sys_.species:
            cf = SPECIES[s][0]
            for k, nu in cf.items(): J[hi][sys_.idx[k]] += sys_.sp_z[s] * nu * C[s] / qs
        for j, p in enumerate(active):
            for k, nu in sys_.sdefs[p]['comps'].items(): J[n + j][sys_.idx[k]] = nu
        try:
            d = _gauss(J, [-v for v in F])
        except SolverError:
            return u, w, C, x, False
        # adım sınırlama + çizgi araması
        mx = max(abs(v) for v in d[:n]) if n else 0
        lam = 1.0 if mx <= 2.3 else 2.3 / mx
        ok = False
        for _ in range(40):
            un = [u[i] + lam * d[i] for i in range(n)]
            wn = [w[j] + lam * d[n + j] for j in range(P)]
            if any(v < -1e-18 for v in wn):
                # negatif katı: adımı katıya kadar kıs
                lam *= 0.5; continue
            wn = [max(v, 0.0) for v in wn]
            Fn, Cn, xn = resid(un, wn); nn = norm(Fn)
            if nn < nf * (1 - 1e-4 * lam) or nn < 1e-11:
                u, w, F, C, x, nf, ok = un, wn, Fn, Cn, xn, nn, True; break
            lam *= 0.5
        if not ok:
            return u, w, C, x, nf < 1e-8
    return u, w, C, x, nf < 1e-8

def speciate(T: Dict[str, float], V: float, candidates: Optional[List[str]] = None,
             extra_solids: Optional[Dict[str, dict]] = None, co2_sat: Optional[float] = None,
             max_solids: int = 12) -> Solution:
    """T: bileşen -> toplam mol (H hariç; H yük dengesinden gelir). V litre. candidates: izin verilen katı adları (None = hepsi)."""
    if V <= 0: raise SolverError('hacim sıfır')
    present = [c for c, v in T.items() if v > 1e-15]
    comps = [H] + [c for c in present if c != H]
    species = [s for s, (cf, _) in SPECIES.items() if all((k in comps) for k in cf)]
    sdefs = {}
    for name, d in list(SOLIDS.items()) + list((extra_solids or {}).items()):
        if candidates is not None and name not in candidates and not (extra_solids and name in extra_solids): continue
        if all((k in comps) for k in d['comps']): sdefs[name] = d
    Tc = {c: T[c] / V for c in present}
    sol = Solution()
    I = 0.0
    prev_u = None; active: List[str] = []; w_state: Dict[str, float] = {}
    fixed = None
    for outer in range(8):
        gam = _gam_table(comps, I)
        sysm = _System(comps, species, list(sdefs), sdefs, Tc, gam, fixed)
        u0 = {c: (math.log(max(Tc[c], 1e-30)) if c != H else math.log(1e-7)) for c in comps}
        if prev_u: u0.update(prev_u)
        act = list(active); w0 = {p: w_state.get(p, 0.0) for p in act}
        u, w, C, x, ok = _newton(sysm, u0, w0, act)
        # katı faz aktif küme döngüsü
        for _ in range(max_solids * 3):
            uu = {c: u[i] for i, c in enumerate(comps)}
            # negatif / çok küçük katıları at
            drop = [p for j, p in enumerate(act) if w[j] <= 1e-14]
            if drop:
                keep = [(p, w[j]) for j, p in enumerate(act) if p not in drop]
                act = [p for p, _ in keep]; w0 = {p: v for p, v in keep}
                u, w, C, x, ok = _newton(sysm, uu, w0, act); continue
            # doygunluk indeksi
            best, bsi = None, 1e-7
            for p, d in sdefs.items():
                if p in act: continue
                si = (sum(nu * uu[k] for k, nu in d['comps'].items()) - sysm.sol_logk[p] * LN10) / LN10
                if si > bsi: best, bsi = p, si
            if best is None: break
            # başlangıç katı miktarı: serbest derişimden bisection
            d = sdefs[best]
            hi_w = min((Tc[k] / nu) for k, nu in d['comps'].items() if nu > 0 and k != H) if any(nu > 0 and k != H for k, nu in d['comps'].items()) else 1e-3
            lo_w, hi_b = 0.0, hi_w * 0.999999
            def si_at(wv):
                s = 0.0
                for k, nu in d['comps'].items():
                    if k == H: s += nu * uu[k]; continue
                    xk = math.exp(uu[k]) - nu * wv
                    if xk <= 1e-300: return -1e9
                    s += nu * math.log(xk)
                return (s - sysm.sol_logk[best] * LN10) / LN10
            for _b in range(80):
                mid = 0.5 * (lo_w + hi_b)
                if si_at(mid) > 0: lo_w = mid
                else: hi_b = mid
            w_init = max(0.5 * (lo_w + hi_b), 1e-12)
            act2 = act + [best]; w02 = {p: w[j] for j, p in enumerate(act)}; w02[best] = w_init
            u2 = dict(uu)
            for k, nu in d['comps'].items():
                if k != H: u2[k] = math.log(max(math.exp(uu[k]) - nu * w_init * 0.5, 1e-30)) if math.exp(uu[k]) > nu * w_init * 0.5 else uu[k] - 2
            un, wn, Cn, xn, ok2 = _newton(sysm, u2, w02, act2)
            if not ok2 and w_init > 1e-12:
                # daha temkinli dene
                u2 = dict(uu); w02[best] = w_init * 0.1
                un, wn, Cn, xn, ok2 = _newton(sysm, u2, w02, act2)
            u, w, C, x, act = un, wn, Cn, xn, act2; ok = ok2
            if not ok2: break
        # iyonik şiddet güncelle
        I_new = 0.5 * (sum(ZC[c] ** 2 * x[i] for i, c in enumerate(comps)) + sum(sysm.sp_z[s] ** 2 * C[s] for s in species))
        prev_u = {c: u[i] for i, c in enumerate(comps)}; active = act; w_state = {p: w[j] for j, p in enumerate(act)}
        # CO2 açık sistem sınırı
        if co2_sat is not None and 'CO3^2-' in comps and 'H2CO3' in species and fixed is None and C.get('H2CO3', 0) > co2_sat * 1.0000001:
            fixed = co2_sat; continue
        if abs(I_new - I) < 1e-6 and outer > 0: I = I_new; break
        I = I_new
    # sonuç
    sol.converged = ok
    sol.ionic_strength = I
    for i, c in enumerate(comps): sol.free[c] = x[i]
    sol.conc = dict(sol.free)
    for s in species: sol.conc[s] = C[s]
    sol.solids = {p: w[j] * V for j, p in enumerate(act)}
    sol.pH = -math.log10(max(x[0] * gam[H], 1e-30))
    # CO2 gazı: kaybolan karbonat
    if 'CO3^2-' in Tc and fixed is not None:
        in_sol = (sol.free.get('CO3^2-', 0) + sum(sol.conc.get(s, 0) for s in species if 'CO3^2-' in SPECIES[s][0])) * V
        in_sol += sum(sol.solids.get(p, 0) * sdefs[p]['comps'].get('CO3^2-', 0) for p in sol.solids)
        sol.co2_gas_mol = max(T['CO3^2-'] - in_sol, 0.0)
    sol.sdefs = sdefs
    return sol
