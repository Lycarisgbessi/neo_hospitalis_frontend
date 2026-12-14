import io

p = 'src/context/AppContext.tsx'
s = io.open(p, encoding='utf-8').read()

# ── 1. Interface PfEpisode (P2, G2-251→262) ──
marker = "/** Audit GO : ouvre une session de travail"
if 'PfEpisode' not in s:
    new_ep = """/**
 * P2 (G2-251→262) : épisode de planification familiale par méthode.
 * Chaque méthode = un épisode tracé (début, rappel, effets, abandon).
 */
export interface PfEpisode {
  id: string;
  patientId: string;
  patientName: string;
  methode: string;
  startedAt: string;
  nextReminder?: string;
  sideEffects?: string;
  discontinued?: { reason: string; date: string };
}

""" + marker
    s = s.replace(marker, new_ep, 1)
    print('1: PfEpisode interface OK')

# ── 2. AppState ──
old2 = """  closePregnancyEpisode: (episodeId: string, issue: EpisodeIssue) => void;"""
new2 = old2 + """
  /** P2 : épisodes PF par méthode. */
  pfEpisodes: PfEpisode[];
  /** P2 : démarre un épisode PF. */
  startPfEpisode: (patientId: string, methode: string) => void;
  /** P2 : abandonne la méthode avec raison. */
  discontinuePf: (episodeId: string, reason: string) => void;"""
assert s.count(old2) == 1
s = s.replace(old2, new2)
print('2: AppState OK')

# ── 3. État + actions ──
old3 = "  const [pregnancies, setPregnancies] = useLocalStorage<PregnancyEpisode[]>('hospi_pregnancies', []);"
new3 = old3 + "\n  // P2 : épisodes PF par méthode\n  const [pfEpisodes, setPfEpisodes] = useLocalStorage<PfEpisode[]>('hospi_pfEpisodes', []);"
assert s.count(old3) == 1
s = s.replace(old3, new3)

# Actions après closePregnancyEpisode
old4 = """    pushAudit('grossesse', `Épisode clôturé — ${episode.patientName} — issue : ${issue}`);
  };"""
new4 = old4 + """

  // ── P2 : PF avancée (G2-251→262) ──
  const startPfEpisode = (patientId: string, methode: string) => {
    const patient = patients.find(p => p.id === patientId);
    if (!patient) return;
    const ep: PfEpisode = {
      id: generateId('PF'),
      patientId,
      patientName: patient.name,
      methode,
      startedAt: new Date().toISOString(),
    };
    setPfEpisodes(prev => [...prev, ep]);
    pushAudit('pf', `${methode} démarrée — ${patient.name}`);
  };

  const discontinuePf = (episodeId: string, reason: string) => {
    setPfEpisodes(prev => prev.map(e => e.id === episodeId
      ? { ...e, discontinued: { reason, date: new Date().toISOString() } }
      : e));
    pushAudit('pf', `Méthode abandonnée — raison : ${reason}`);
  };"""
assert s.count(old4) == 1
s = s.replace(old4, new4)

# ── 4. Value + deps ──
old5 = "    linkBabyToPregnancy,"
new5 = "    linkBabyToPregnancy,\n    pfEpisodes, startPfEpisode, discontinuePf,"
assert s.count(old5) == 1
s = s.replace(old5, new5)

old6 = "    labors, emergencyProtocols, pregnancies,"
new6 = "    labors, emergencyProtocols, pregnancies, pfEpisodes,"
assert s.count(old6) == 1
s = s.replace(old6, new6)

# ── 5. resetAllData ──
old7 = "'hospi_labors', 'hospi_protocols', 'hospi_pregnancies',"
new7 = "'hospi_labors', 'hospi_protocols', 'hospi_pregnancies', 'hospi_pfEpisodes',"
assert s.count(old7) == 1
s = s.replace(old7, new7)

io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('P2-B PF episodes OK')
