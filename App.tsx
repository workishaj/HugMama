
import React, { useState, useEffect, useMemo } from 'react';
import { UserState, AppView, DailyRecoveryPlan, SymptomCheck, Meal } from './types';
import { STORAGE_KEY, SYMPTOMS, DIETARY_OPTIONS, RECOVERY_STAGES } from './constants';
import { generateHugMamaGuidance } from './services/geminiService';

const WISDOM_SNIPPETS = [
  "In Japa, warmth is the key to closing the body's channels after birth.",
  "Digestion is delicate now; warm, liquid foods are your best friends.",
  "Rest is not a luxury, it is the medicine your tissues need to knit back together.",
  "Traditionally, the first 40 days set the foundation for the next 40 years.",
  "Hydration with warming spices like Cumin or Ajwain helps internal healing."
];

const AppLogo = ({ className }: { className?: string }) => (
  <img 
    src="logo.png" 
    alt="HugMama Logo" 
    className={className} 
    onError={(e) => {
      // Fallback in case logo.png is missing: a simple stylized text logo
      e.currentTarget.style.display = 'none';
    }}
  />
);

const App: React.FC = () => {
  const [view, setView] = useState<AppView | 'ONBOARDING_FORM'>('ONBOARDING_FORM');
  const [user, setUser] = useState<UserState | null>(null);
  const [plan, setPlan] = useState<DailyRecoveryPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState(WISDOM_SNIPPETS[0]);
  const [check, setCheck] = useState<SymptomCheck>({ physical: [], emotional: [], lactation: [], custom: '' });
  
  const [selectedMealIndices, setSelectedMealIndices] = useState<Set<number>>(new Set());
  const [expandedMealIndex, setExpandedMealIndex] = useState<number | null>(null);
  const [onboardingStep, setOnboardingStep] = useState(1);
  const [tempUser, setTempUser] = useState<UserState>({
    name: '',
    email: '',
    birthDate: new Date().toISOString().split('T')[0],
    deliveryType: 'Vaginal',
    optedIntoFood: true,
    preferences: ["No preference"]
  });

  const colors = {
    textPrimary: '#4A2B2B',
    textSecondary: '#5D4037',
    textMuted: '#8D6E63',
    accent: '#B76E79',
    bgLight: '#FFF9F9',
    border: '#F2D8D5',
    warning: '#C62828'
  };

  const symptomLabels = {
    physical: 'How does your body feel?',
    emotional: 'How do you feel emotionally?',
    lactation: 'Anything you notice about Lactation?'
  };

  const dateConstraints = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(now.getFullYear() - 1);
    const oneYearAgoStr = oneYearAgo.toISOString().split('T')[0];
    return { min: oneYearAgoStr, max: todayStr };
  }, []);

  const isDateValid = useMemo(() => {
    if (!tempUser.birthDate) return false;
    return tempUser.birthDate >= dateConstraints.min && tempUser.birthDate <= dateConstraints.max;
  }, [tempUser.birthDate, dateConstraints]);

  const hasSelectedSymptom = useMemo(() => {
    return check.physical.length > 0 || 
           check.emotional.length > 0 || 
           check.lactation.length > 0 || 
           (check.custom?.trim().length || 0) > 0;
  }, [check]);

  const saveAppState = (data: { user: UserState | null; plan?: DailyRecoveryPlan | null; check?: SymptomCheck; planDate?: string }) => {
    const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    const newState = { ...existing, ...data };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newState));
  };

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.user) {
          setUser(parsed.user);
          const today = new Date().toISOString().split('T')[0];
          
          if (parsed.plan && parsed.planDate === today) {
            setPlan(parsed.plan);
            if (parsed.check) setCheck(parsed.check);
            const mealIndices = parsed.plan.meals ? parsed.plan.meals.map((_: any, i: number) => i) : [];
            setSelectedMealIndices(new Set(mealIndices));
            setView('PLAN');
          } else {
            setView('CHECKIN');
          }
        } else {
          setView('ONBOARDING_FORM');
        }
      } catch (e) {
        localStorage.removeItem(STORAGE_KEY);
        setView('ONBOARDING_FORM');
      }
    } else {
      setView('ONBOARDING_FORM');
    }
  }, []);

  const recoveryInfo = useMemo(() => {
    if (!user) return { days: 0, stage: RECOVERY_STAGES.WINDOW };
    const birthDate = new Date(user.birthDate);
    const now = new Date();
    const diff = now.getTime() - birthDate.getTime();
    const days = Math.max(0, Math.floor(diff / 86400000));
    
    if (days <= 42) return { days, stage: RECOVERY_STAGES.WINDOW };
    if (days <= 84) return { days, stage: RECOVERY_STAGES.STRENGTHEN };
    if (days <= 182) return { days, stage: RECOVERY_STAGES.RESTORE };
    return { days, stage: RECOVERY_STAGES.THRIVE };
  }, [user]);

  const handleSymptomToggle = (cat: keyof SymptomCheck, s: string) => {
    if (cat === 'custom') return;
    setCheck(prev => {
      const current = new Set(prev[cat] as string[]);
      const okayOption = cat === 'physical' ? 'Feeling okay' : cat === 'emotional' ? 'Okay' : 'Comfortable';
      const isOkayOption = s === okayOption;
      
      if (isOkayOption) {
        return { ...prev, [cat]: current.has(s) ? [] : [s] };
      } else {
        current.delete(okayOption);
        if (current.has(s)) current.delete(s);
        else current.add(s);
        return { ...prev, [cat]: Array.from(current) };
      }
    });
  };

  const handleCheckIn = async () => {
    if (!user || !hasSelectedSymptom) return;
    setLoading(true);
    let snippetIdx = 0;
    const interval = setInterval(() => {
      snippetIdx = (snippetIdx + 1) % WISDOM_SNIPPETS.length;
      setLoadingMsg(WISDOM_SNIPPETS[snippetIdx]);
    }, 3000);

    setExpandedMealIndex(null);
    try {
      const result = await generateHugMamaGuidance(user, check);
      setPlan(result);
      const mealIndices = result.meals ? result.meals.map((_, i: number) => i) : [];
      setSelectedMealIndices(new Set(mealIndices));
      saveAppState({ user, plan: result, check: check, planDate: new Date().toISOString().split('T')[0] });
      setView('PLAN');
    } catch (e) {
      console.error("HugMama Error:", e);
      setView('PLAN');
    } finally {
      clearInterval(interval);
      setLoading(false);
    }
  };

  const handleShareWithVillage = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!plan || !user) return;
    const selectedMeals = plan.meals?.filter((_, i: number) => selectedMealIndices.has(i)) || [];
    if (selectedMeals.length === 0) return;

    let message = `Menu for ${user.name}\n\n`;
    selectedMeals.forEach((m, idx) => {
      message += `${m.name} - ${m.category}\n\n`;
      message += `1) Ingredients:\n`;
      m.ingredients?.forEach(ing => message += `- ${ing}\n`);
      message += `\n2) Instructions:\n`;
      m.instructions?.forEach((ins, i) => message += `${i + 1}. ${ins}\n`);
      if (idx < selectedMeals.length - 1) message += `\n--------------------------\n\n`;
    });

    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
  };

  if (view === 'ONBOARDING_FORM') {
    return (
      <div className="min-h-screen flex flex-col bg-[#FFF5F5] fade-in" style={{ color: colors.textPrimary }}>
        <div className="flex-1 flex flex-col p-6 max-w-md mx-auto w-full">
          <header className="flex justify-between items-center py-6 mb-4">
            {onboardingStep > 1 ? (
              <button 
                onClick={() => setOnboardingStep(1)} 
                className="text-[11px] uppercase tracking-widest flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#F2D8D5] shadow-sm active:scale-95 transition-all"
                style={{ color: colors.accent }}
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 19l-7-7 7-7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>
                Back
              </button>
            ) : <div className="w-10"></div>}
            <span className="text-[11px] uppercase tracking-widest font-semibold" style={{ color: colors.textMuted }}>Step {onboardingStep} of 2</span>
          </header>

          <main className="flex-1 bg-white rounded-[32px] p-8 border border-[#F2D8D5] shadow-sm space-y-8">
            {onboardingStep === 1 ? (
              <div className="space-y-8 fade-in">
                <div className="flex flex-col items-center text-center space-y-4 mb-4">
                   <AppLogo className="w-32 h-auto" />
                  <div className="space-y-1 w-full overflow-hidden">
                    <h1 className="text-3xl serif italic" style={{ color: colors.textPrimary }}>HugMama</h1>
                    <p className="text-[14px] italic opacity-80" style={{ color: colors.textSecondary }}>Healing new moms through nutrition</p>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-widest block" style={{ color: colors.accent }}>Your Name</label>
                    <input 
                      type="text" 
                      value={tempUser.name} 
                      onChange={e => setTempUser({...tempUser, name: e.target.value})} 
                      placeholder="e.g. Anjali" 
                      className="w-full bg-[#FFF9F9] border border-[#F2D8D5] rounded-xl p-4 text-base outline-none focus:border-[#B76E79] transition-colors placeholder:opacity-40" 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-widest block" style={{ color: colors.accent }}>Date of Delivery</label>
                    <input 
                      type="date" 
                      value={tempUser.birthDate} 
                      min={dateConstraints.min}
                      max={dateConstraints.max}
                      onChange={e => setTempUser({...tempUser, birthDate: e.target.value})} 
                      className={`w-full bg-[#FFF9F9] border rounded-xl p-4 text-base outline-none transition-colors ${!isDateValid ? 'border-red-300' : 'border-[#F2D8D5]'}`} 
                    />
                    {!isDateValid && tempUser.birthDate && (
                      <p className="text-[10px] italic mt-1 px-1" style={{ color: colors.warning }}>We focus on your first year of healing.</p>
                    )}
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] uppercase tracking-widest block" style={{ color: colors.accent }}>Delivery Type</label>
                    <div className="grid grid-cols-2 gap-3">
                      {['Vaginal', 'C-section'].map(type => (
                        <button 
                          key={type} 
                          onClick={() => setTempUser({...tempUser, deliveryType: type as any})} 
                          className={`py-4 rounded-xl border text-[11px] uppercase tracking-widest transition-all ${tempUser.deliveryType === type ? 'text-white' : ''}`}
                          style={{ 
                            backgroundColor: tempUser.deliveryType === type ? colors.accent : 'white',
                            borderColor: tempUser.deliveryType === type ? colors.accent : '#F2D8D5',
                            color: tempUser.deliveryType === type ? 'white' : colors.textMuted
                          }}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="pt-4">
                  <button 
                    disabled={!tempUser.name || !isDateValid} 
                    onClick={() => setOnboardingStep(1 + 1)} 
                    className="w-full text-white py-5 rounded-full uppercase tracking-widest text-[11px] disabled:opacity-30 shadow-md active:scale-95 transition-all"
                    style={{ backgroundColor: colors.accent }}
                  >
                    Next Step
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-8 fade-in">
                <div className="space-y-1">
                  <h2 className="text-2xl serif italic">Nourishment</h2>
                  <p className="text-[14px] mt-2" style={{ color: colors.textSecondary }}>
                    Healing starts within. What are your dietary preferences?
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 max-h-[35vh] overflow-y-auto pr-1">
                  {DIETARY_OPTIONS.map(opt => (
                    <button 
                      key={opt} 
                      onClick={() => {
                        const current = new Set(tempUser.preferences);
                        if (opt === "No preference") {
                          setTempUser({...tempUser, preferences: ["No preference"]});
                        } else {
                          current.delete("No preference");
                          if (current.has(opt)) current.delete(opt);
                          else current.add(opt);
                          setTempUser({...tempUser, preferences: Array.from(current.size ? current : ["No preference"])});
                        }
                      }} 
                      className={`p-3 rounded-xl border text-[10px] uppercase tracking-widest transition-all ${tempUser.preferences.includes(opt) ? 'text-white' : ''}`}
                      style={{ 
                        backgroundColor: tempUser.preferences.includes(opt) ? colors.accent : 'white',
                        borderColor: tempUser.preferences.includes(opt) ? colors.accent : '#F2D8D5',
                        color: tempUser.preferences.includes(opt) ? 'white' : colors.textMuted
                      }}
                    >
                      {opt}
                    </button>
                  ))}
                </div>

                <div className="pt-4 text-center">
                  <p className="text-[14px] italic mb-4" style={{ color: colors.textSecondary }}>Postpartum healing, the vegetarian way</p>
                  <button 
                    onClick={() => {
                      setUser(tempUser);
                      saveAppState({ user: tempUser });
                      setView('CHECKIN');
                    }} 
                    className="w-full text-white py-5 rounded-full uppercase tracking-widest text-[11px] shadow-lg active:scale-95 transition-all"
                    style={{ backgroundColor: colors.accent }}
                  >
                    Start My Journey
                  </button>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF9F9] max-w-md mx-auto flex flex-col shadow-2xl relative overflow-hidden" style={{ color: colors.textPrimary }}>
      <header className="px-8 pt-10 pb-4 flex flex-col items-center sticky top-0 z-50 bg-[#FFF9F9]/95 backdrop-blur-sm border-b border-[#F2D8D5]/30">
        <div className="w-full flex justify-between items-center mb-1">
          {view === 'CHECKIN' ? (
            <button 
              onClick={() => {
                if(user) { setTempUser(user); setView('ONBOARDING_FORM'); setOnboardingStep(1); }
              }}
              className="text-[9px] uppercase tracking-widest flex items-center gap-1 opacity-60 hover:opacity-100 transition-all"
              style={{ color: colors.textMuted }}
            >
              <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 19l-7-7 7-7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>
              Settings
            </button>
          ) : view === 'PLAN' ? (
            <button 
              onClick={() => setView('CHECKIN')}
              className="text-[9px] uppercase tracking-widest flex items-center gap-1 opacity-60 hover:opacity-100 transition-all"
              style={{ color: colors.textMuted }}
            >
              <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 19l-7-7 7-7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>
              Back
            </button>
          ) : <div className="w-10"></div>}
          <h1 className="text-xl serif italic" style={{ color: colors.textPrimary }}>HugMama</h1>
          <div className="w-10"></div>
        </div>
        <div className="text-center w-full overflow-hidden">
          <p className="text-[10px] italic opacity-80" style={{ color: colors.textSecondary }}>Healing new moms through nutrition</p>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-5 pb-20">
        {loading ? (
          <div className="flex-1 flex flex-col justify-center items-center p-12 text-center space-y-8 min-h-[60vh] fade-in">
            <div className="relative flex flex-col items-center">
              <div className="w-16 h-16 border-2 rounded-full animate-spin mb-4" style={{ borderColor: `${colors.accent}22`, borderTopColor: colors.accent }}></div>
              <AppLogo className="w-10 h-auto opacity-60" />
            </div>
            <div className="space-y-2">
               <p className="text-lg serif italic" style={{ color: colors.textPrimary }}>Gathering wisdom...</p>
               <p className="text-[13px] italic max-w-[200px] leading-relaxed mx-auto duration-500" style={{ color: colors.textMuted }}>{loadingMsg}</p>
            </div>
          </div>
        ) : (
          <div className="fade-in space-y-8 py-6">
            {view === 'CHECKIN' && (
              <div className="space-y-8">
                <div className="bg-white p-6 rounded-[24px] border border-[#F2D8D5] shadow-sm">
                  <span className="text-[9px] uppercase tracking-[0.2em] block mb-2 font-medium" style={{ color: colors.accent }}>Checking in</span>
                  <p className="text-xl leading-tight serif italic">
                    How is your body and mind today, {user?.name}?
                  </p>
                </div>
                
                {(['physical', 'emotional', 'lactation'] as const).map(cat => (
                  <section key={cat} className="space-y-3">
                    <h3 className="text-[10px] font-medium tracking-tight ml-2 uppercase opacity-60" style={{ color: colors.accent }}>{symptomLabels[cat]}</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {SYMPTOMS[cat].map(s => (
                        <button 
                          key={s} 
                          onClick={() => handleSymptomToggle(cat, s)} 
                          className="px-3.5 py-2.5 rounded-full text-[11px] border transition-all active:scale-95"
                          style={{ 
                            backgroundColor: check[cat]?.includes(s) ? colors.accent : 'white',
                            borderColor: check[cat]?.includes(s) ? colors.accent : '#F2D8D5',
                            color: check[cat]?.includes(s) ? 'white' : colors.textSecondary
                          }}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </section>
                ))}

                <section className="space-y-3">
                  <h3 className="text-[10px] font-medium tracking-tight ml-2 uppercase opacity-60" style={{ color: colors.accent }}>Something else on your mind?</h3>
                  <textarea
                    value={check.custom}
                    onChange={(e) => setCheck(prev => ({ ...prev, custom: e.target.value }))}
                    placeholder="Describe any other symptoms or feelings..."
                    className="w-full bg-white border border-[#F2D8D5] rounded-[20px] p-4 text-[13px] outline-none focus:border-[#B76E79] transition-colors placeholder:opacity-40 min-h-[100px] resize-none"
                    style={{ color: colors.textSecondary }}
                  />
                </section>
                
                <div className="pt-4">
                  <button 
                    disabled={!hasSelectedSymptom}
                    onClick={handleCheckIn} 
                    className="w-full text-white py-4 rounded-full uppercase tracking-widest text-[11px] shadow-lg active:scale-95 transition-all disabled:opacity-30 disabled:shadow-none"
                    style={{ backgroundColor: colors.accent }}
                  >
                    Show My Healing Rhythm
                  </button>
                  {!hasSelectedSymptom && (
                    <p className="text-center text-[10px] mt-3 italic opacity-60" style={{ color: colors.textMuted }}>Please select at least one feeling or describe yours to continue.</p>
                  )}
                </div>
              </div>
            )}

            {view === 'PLAN' && plan && (
              <div className="space-y-8">
                {plan.escalation?.isRedFlag && (
                  <div className="bg-[#FFF2F2] border-2 border-red-200 p-6 rounded-[24px] space-y-3 shadow-xl ring-4 ring-red-50/50">
                    <div className="flex items-center gap-3">
                       <div className="w-8 h-8 rounded-full bg-red-600 flex items-center justify-center text-white">
                         <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                       </div>
                       <span className="text-[10px] uppercase tracking-widest text-red-600 font-bold">Safety Alert</span>
                    </div>
                    <p className="text-[15px] text-[#4E1A1A] serif italic leading-relaxed">{plan.escalation.message}</p>
                    <button className="w-full bg-red-600 text-white p-3 rounded-full text-center text-[11px] uppercase tracking-widest font-bold shadow-md">
                      {plan.escalation.action}
                    </button>
                  </div>
                )}

                <div className="bg-white px-5 py-4 rounded-[20px] border border-[#F2D8D5] flex justify-between items-center shadow-sm">
                  <div className="space-y-0.5">
                    <p className="text-[9px] uppercase tracking-[0.2em] font-bold" style={{ color: colors.accent }}>{recoveryInfo.stage.label}</p>
                    <p className="text-[12px] serif italic" style={{ color: colors.textMuted }}>Healing Day {recoveryInfo.days}</p>
                  </div>
                  <button 
                    onClick={() => setView('CHECKIN')} 
                    className="px-3 py-2 rounded-full flex items-center gap-1.5 transition-all bg-[#B76E790a] hover:bg-[#B76E7915]" 
                    style={{ color: colors.accent }}
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    <span className="text-[9px] uppercase tracking-wider font-bold">Update Symptoms</span>
                  </button>
                </div>

                <div className="space-y-3 px-1">
                  <p className="text-[17px] leading-relaxed serif italic" style={{ color: colors.textPrimary }}>
                    "{plan.validation}"
                  </p>
                  {plan.secretWisdom && (
                    <div className="bg-[#B76E7908] px-4 py-3 rounded-xl border-l-2" style={{ borderColor: colors.accent }}>
                       <p className="text-[11px] italic opacity-80" style={{ color: colors.textSecondary }}>Wisdom: {plan.secretWisdom}</p>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                   <div className="px-1 py-1">
                      <div className="flex items-center gap-2 mb-1.5">
                        <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: colors.accent }}></div>
                        <span className="text-[9px] uppercase tracking-[0.2em] font-bold opacity-60" style={{ color: colors.accent }}>Today's Theme</span>
                      </div>
                      <div className="flex flex-wrap items-baseline gap-3">
                        <h2 className="text-xl serif italic leading-tight" style={{ color: colors.textPrimary }}>{plan.focus}</h2>
                        <div className="flex items-center gap-1.5 bg-[#B76E790a] border border-[#F2D8D5] px-2.5 py-1 rounded-full">
                          <span className="text-[8px] uppercase tracking-widest font-medium opacity-50" style={{ color: colors.textSecondary }}>Ease:</span>
                          <span className="text-[12px] serif italic leading-none" style={{ color: colors.textSecondary }}>{plan.ignore}</span>
                        </div>
                      </div>
                   </div>
                   <div className="bg-white p-6 rounded-[24px] border border-[#F2D8D5] shadow-sm space-y-5">
                    {(plan.actions || []).map((a: string, i: number) => (
                      <div key={i} className="flex gap-3 items-start">
                        <span className="text-base leading-none pt-0.5" style={{ color: colors.accent }}>•</span>
                        <p className="text-[14px] leading-relaxed" style={{ color: colors.textSecondary }}>{a}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {user?.optedIntoFood && (plan.meals || []).length > 0 && (
                  <div className="space-y-5">
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center px-1">
                        <h3 className="text-lg serif italic">Nourishment</h3>
                        <button 
                          onClick={handleShareWithVillage} 
                          className="bg-[#25D366] text-white px-4 py-2 rounded-full text-[9px] uppercase tracking-widest shadow-md active:scale-95 transition-all flex items-center gap-1.5"
                        >
                          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>
                          <span>Share Menu</span>
                        </button>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {plan.meals.map((m: any, i: number) => {
                        const isExpanded = expandedMealIndex === i;
                        const isSelected = selectedMealIndices.has(i);
                        return (
                          <div key={i} className={`bg-white rounded-[20px] border transition-all ${isSelected ? 'shadow-sm ring-1 ring-[#F2D8D5]' : 'opacity-60'}`} style={{ borderColor: isSelected ? colors.accent : '#F2D8D5' }}>
                            <div onClick={() => setExpandedMealIndex(isExpanded ? null : i)} className="p-5 cursor-pointer flex justify-between items-start">
                              <div className="space-y-1 flex-1 pr-4">
                                <span className="text-[7px] uppercase tracking-[0.2em] font-bold" style={{ color: colors.accent }}>{m.category}</span>
                                <h4 className="text-base serif italic leading-tight">{m.name}</h4>
                                <p className="text-[11px] leading-snug italic opacity-70" style={{ color: colors.textMuted }}>{m.why}</p>
                              </div>
                              <div className="flex flex-col items-center gap-4">
                                <div onClick={(e) => { e.stopPropagation(); const next = new Set(selectedMealIndices); isSelected ? next.delete(i) : next.add(i); setSelectedMealIndices(next); }} className="w-8 h-8 rounded-full border flex items-center justify-center transition-all" style={{ backgroundColor: isSelected ? colors.accent : 'transparent', borderColor: isSelected ? colors.accent : '#F2D8D5', color: 'white' }}>
                                  {isSelected ? <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3"><path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round"/></svg> : <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#F2D8D5' }}></div>}
                                </div>
                                <svg className={`w-4 h-4 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} style={{ color: colors.accent, opacity: 0.4 }} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                              </div>
                            </div>
                            {isExpanded && (
                              <div className="px-5 pb-6 space-y-5 border-t border-[#F2D8D5]/30 pt-4 bg-[#FFF9F9]/20 rounded-b-[20px]">
                                <div className="space-y-2">
                                  <p className="text-[9px] uppercase tracking-widest font-bold opacity-60" style={{ color: colors.accent }}>Ingredients</p>
                                  <ul className="grid grid-cols-1 gap-1.5 text-[13px]" style={{ color: colors.textSecondary }}>
                                    {m.ingredients.map((ing: string, idx: number) => (
                                      <li key={idx} className="flex gap-2 items-center">
                                        <div className="w-1 h-1 rounded-full flex-shrink-0" style={{ backgroundColor: colors.accent }}></div>
                                        {ing}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                                <div className="space-y-2">
                                  <p className="text-[9px] uppercase tracking-widest font-bold opacity-60" style={{ color: colors.accent }}>Preparation</p>
                                  <ol className="space-y-3 text-[13px]" style={{ color: colors.textSecondary }}>
                                    {m.instructions.map((ins: string, idx: number) => (
                                      <li key={idx} className="flex gap-3">
                                        <span className="text-[9px] font-bold bg-[#B76E7922] w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0" style={{ color: colors.accent }}>{idx + 1}</span>
                                        <span className="leading-relaxed">{ins}</span>
                                      </li>
                                    ))}
                                  </ol>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="pt-6 pb-12 flex justify-center">
                  <p className="text-[10px] text-center max-w-[260px] italic opacity-40 leading-relaxed">
                    Holistic Preventive Care and wellness support (non-medical). Always consult your doctor for medical concerns.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
