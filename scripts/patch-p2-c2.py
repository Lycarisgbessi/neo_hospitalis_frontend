import io

p = 'src/pages/GynecoPage.tsx'
s = io.open(p, encoding='utf-8').read()
NL = chr(10)

# ── 1. PF : remplacer les options hardcoded par la liste PF_METHODS ──
old_pf = "<option></option><option>Pilule orale combinée</option><option>Micropilule progestative</option><option>Injectable (DMPA)</option><option>Implant</option><option>DIU Cuivre</option><option>DIU Hormonal</option><option>Préservatif</option>"
new_pf = "<option></option>" + chr(10) + "                                    {PF_METHODS.map(m => (" + chr(10) + "                                      <option key={m.id} value={m.label}>{m.label}{m.durationYears ? ` (${m.durationYears} ans)` : ''}{m.reminderDays ? ` (rappel ${m.reminderDays}j)` : ''}</option>" + chr(10) + "                                    ))}"
if old_pf in s:
    s = s.replace(old_pf, new_pf, 1)
    print('1: PF méthodes OK')
else:
    print('1: PF skip')

# ── 2. Gynéco : mammaire input → ajouter screening col + infertilité après ──
mammaire_line = None
lines = s.split(NL)
for i, l in enumerate(lines):
    if 'mammaire' in l and 'Input' in l:
        mammaire_line = i
        break

if mammaire_line is not None:
    # Trouver la fin de cette div (le </div> qui ferme le wrapper)
    insert_idx = mammaire_line + 1
    # Chercher le </div> qui ferme le div parent de l'input mammaire
    depth = 0
    for j in range(mammaire_line, len(lines)):
        if '<div' in lines[j]: depth += 1
        if '</div>' in lines[j]: depth -= 1
        if depth == 0:
            insert_idx = j + 1
            break

    onco_infert = NL.join([
        '',
        "                                  {/* P2 : screening cancer du col (G2-276→282) */}",
        "                                  <div className='mt-3 p-3 bg-white rounded-lg border border-teal-200 space-y-2'>",
        "                                    <h4 className='text-xs font-bold text-teal-900'>Screening cancer du col</h4>",
        "                                    <div className='flex flex-wrap gap-1.5'>",
        "                                      {(['iva_neg', 'iva_pos', 'pap_normal', 'pap_ascus', 'pap_lsil', 'pap_hsil', 'hpv_neg', 'hpv_pos'] as const).map(r => (",
        "                                        <button key={r} type='button'",
        "                                          onClick={() => setScreeningResult(screeningResult === r ? '' : r)}",
        "                                          className={`text-[11px] font-bold px-2 py-1 rounded-md border transition-colors ${screeningResult === r ? 'bg-teal-600 text-white border-teal-600' : 'bg-white text-teal-700 border-teal-200 hover:bg-teal-50'}`}>",
        "                                          {r.replace('pap_', 'Pap ').replace('iva_', 'IVA ').replace('hpv_', 'HPV ').replace('_', ' ')}",
        "                                        </button>",
        "                                      ))}",
        "                                    </div>",
        "                                    {screeningResult && (",
        "                                      <p className={`text-xs font-semibold px-2 py-1.5 rounded ${screeningResult.includes('pos') || screeningResult.includes('hsil') ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>",
        "                                        📋 {cervicalRecommendation(screeningResult as never)}",
        "                                      </p>",
        "                                    )}",
        "                                  </div>",
        '',
        "                                  {/* P2 : infertilité — bilan de couple (G2-263→275) */}",
        "                                  <div className='mt-3 p-3 bg-white rounded-lg border border-violet-200 space-y-2'>",
        "                                    <h4 className='text-xs font-bold text-violet-900 flex items-center justify-between'>",
        "                                      <span>Bilan d'infertilité</span>",
        "                                      <button type='button' className='text-[10px] font-semibold text-violet-600 underline' onClick={() => setShowInfert(!showInfert)}>",
        "                                        {showInfert ? 'Masquer' : 'Ouvrir le bilan'}",
        "                                      </button>",
        "                                    </h4>",
        "                                    {showInfert && (",
        "                                      <div className='space-y-2'>",
        "                                        <div className='grid grid-cols-2 gap-2'>",
        "                                          <select value={infType} onChange={e => setInfType(e.target.value as 'primaire' | 'secondaire')} className='w-full h-8 rounded-md border border-slate-300 bg-white px-2 text-sm'>",
        "                                            <option value='primaire'>Primaire</option><option value='secondaire'>Secondaire</option>",
        "                                          </select>",
        "                                          <Input type='number' value={infDuree} onChange={e => setInfDuree(e.target.value)} placeholder='Durée (mois)' className='bg-white text-sm' />",
        "                                        </div>",
        "                                        <Input value={infHsg} onChange={e => setInfHsg(e.target.value)} placeholder='HSG : perméabilité tubaire' className='bg-white text-sm' />",
        "                                        <Input value={infSperm1} onChange={e => setInfSperm1(e.target.value)} placeholder='Spermogramme' className='bg-white text-sm' />",
        "                                        {infHsg && infSperm1 && (",
        "                                          <p className='text-xs font-semibold px-2 py-1.5 rounded bg-violet-50 text-violet-700'>",
        "                                            🔍 Facteur identifié : {infertilityFactor({ dureeMois: parseInt(infDuree) || 0, type: infType, hsg: infHsg, spermogramme1: infSperm1 })}",
        "                                          </p>",
        "                                        )}",
        "                                      </div>",
        "                                    )}",
        "                                  </div>",
    ])
    lines[insert_idx:insert_idx] = onco_infert
    s = NL.join(lines)
    print('2: onco + infertilité OK')
else:
    print('2: mammaire non trouvé')

# ── 3. SGBV : bouton + panneau dans l'en-tête patiente ──
if 'showSgbv' not in s:
    # Ajouter les états
    old3 = "  const [bpDonneurGroupe, setBpDonneurGroupe] = useState('');"
    new3 = old3 + NL + "  // P2 : SGBV" + NL + "  const [showSgbv, setShowSgbv] = useState(false);" + NL + "  const [sgbvDateViol, setSgbvDateViol] = useState('');" + NL + "  const [sgbvSteps, setSgbvSteps] = useState<Record<string, boolean>>({});"
    s = s.replace(old3, new3, 1)
    # Bouton SGBV dans l'en-tête
    proto_btn = " Protocole d'urgence" 
    proto_idx = s.find(proto_btn)
    if proto_idx != -1:
        # Trouver le bouton protocole complet et insérer le bouton SGBV avant
        btn_start = s.rfind('<Button', 0, proto_idx)
        btn_line_start = s.rfind(NL, 0, btn_start)
        sgbv_btn = NL + "                    {/* P2 : SGBV */}" + NL + "                    {selectedPatient.status !== 'deceased' && (" + NL + "                      <Button type='button' variant='outline' size='sm' className='rounded-xl border-violet-300 text-violet-700 hover:bg-violet-50' onClick={() => setShowSgbv(!showSgbv)}>" + NL + "                        SGBV" + NL + "                      </Button>" + NL + "                    )}"
        s = s[:btn_line_start] + sgbv_btn + s[btn_line_start:]
    # Panneau SGBV : insérer avant le bandéau PTME
    ptme_marker = "🧬 PTME"
    ptme_idx = s.find(ptme_marker)
    if ptme_idx != -1:
        # Trouver le début du div PTME
        ptme_div_start = s.rfind('<div className=', 0, ptme_idx)
        ptme_block_start = s.rfind('{/*', 0, ptme_idx)
        ptme_line_start = s.rfind(NL, 0, ptme_div_start)
        sgbv_panel = [
            "            {/* P2 : SGBV — protocole (G2-241→250) */}",
            "            {showSgbv && selectedPatient && (",
            "              <div className='px-6 py-4 bg-violet-50 border-b-2 border-violet-300 space-y-3'>",
            "                <p className='text-sm font-bold text-violet-900 flex items-center justify-between'>",
            "                  <span>🔒 SGBV — Prise en charge des violences sexuelles</span>",
            "                  <button type='button' className='text-xs text-slate-400 underline' onClick={() => setShowSgbv(false)}>Fermer</button>",
            "                </p>",
            "                <div className='grid grid-cols-2 gap-2'>",
            "                  <div>",
            "                    <label className='text-xs font-semibold text-violet-600 block mb-1'>Date des faits</label>",
            "                    <Input type='date' value={sgbvDateViol} onChange={e => setSgbvDateViol(e.target.value)} className='bg-white' />",
            "                  </div>",
            "                  <div>",
            "                    <label className='text-xs font-semibold text-violet-600 block mb-1'>Fenêtre PEP</label>",
            "                    {sgbvDateViol && (() => {",
            "                      const h = pepWindowHours(sgbvDateViol);",
            "                      if (h === null) return <p className='text-xs text-slate-400'>Date invalide</p>;",
            "                      return h > 0",
            "                        ? <p className='text-xs font-bold text-emerald-700'>⏱️ PEP possible — {h} h restantes</p>",
            "                        : <p className='text-xs font-bold text-red-700'>⚠️ Fenêtre 72 h dépassée</p>;",
            "                    })()}",
            "                  </div>",
            "                </div>",
            "                <div className='space-y-1'>",
            "                  <p className='text-xs font-semibold text-violet-800'>Checklist :</p>",
            "                  {SGBV_STEPS.map(st => {",
            "                    const done = sgbvSteps[st.key as string];",
            "                    return (",
            "                      <button key={st.key as string} type='button'",
            "                        onClick={() => setSgbvSteps(prev => ({ ...prev, [st.key as string]: !prev[st.key as string] }))}",
            "                        className={`w-full text-left text-xs px-3 py-1.5 rounded-lg border transition-colors ${done ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-white border-violet-200 text-slate-700 hover:bg-violet-50'}`}>",
            "                        {done ? '✅' : '⬜'} {st.label}",
            "                      </button>",
            "                    );",
            "                  })}",
            "                </div>",
            "                <p className='text-[10px] text-violet-500'>🔒 Dossier à marquer CONFIDENTIEL — accès restreint.</p>",
            "              </div>",
            "            )}",
        ]
        s = s[:ptme_line_start] + NL.join(sgbv_panel) + NL + s[ptme_line_start:]
    print('3: SGBV OK')
else:
    print('3: SGBV déjà présent')

io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('P2-C2 TERMINÉ')
