/* ============================================================
   You vs You v4 - program definitions
   PPL-8 v2 is the active rotation. v1 is the archived original,
   read straight from ppl-data.js so its prescriptions never change.
   ============================================================ */
(function(){
const R = (id, sets, reps, o) => Object.assign({ id, sets, reps }, o || {});
const V2 = [
  { dayId:'PUSH_A', name:'Push A', focus:'Chest strength', emphasis:'strength', priority:'Heavy bench, upper chest, shoulders and triceps.', ex:[
    R('BB_FLAT_BENCH',4,'4-6'), R('DB_INCLINE_PRESS',3,'6-10'), R('DB_HEX_PRESS',2,'10-15'), R('MC_SHOULDER_PRESS',3,'6-10'),
    R('PEC_DECK',2,'10-15'), R('DB_LATERAL',3,'12-20'), R('CABLE_PRESSDOWN',3,'10-15'), R('CABLE_OH_TRI',2,'10-15'), R('CABLE_TRI_1A',2,'12-15') ]},
  { dayId:'PULL_A', name:'Pull A', focus:'Back strength', emphasis:'strength', priority:'Back thickness, lat strength, rear delts and biceps.', ex:[
    R('PL_CS_ROW',4,'6-8'), R('LAT_PULLDOWN',3,'6-10'), R('CABLE_ROW',3,'8-12'), R('SA_PULLDOWN',2,'12-15'),
    R('MC_REAR_FLY',3,'12-15'), R('DB_INCLINE_CURL',3,'8-12'), R('DB_HAMMER_CURL',3,'10-12'), R('EZ_CURL',2,'10-15') ]},
  { dayId:'LEGS_A', name:'Legs A', focus:'Squat strength', emphasis:'strength', priority:'Heavy squats first. Accessories can move around.', ex:[
    R('BB_BACK_SQUAT',4,'4-6'), R('LEG_PRESS',3,'8-12'), R('LYING_HAM_CURL',3,'8-12'), R('DB_BSS',2,'8-10'),
    R('HIP_ADDUCTOR',2,'12-15'), R('BACK_EXT_GLUTE',3,'10-15'), R('SEATED_CALF',3,'10-15') ]},
  { dayId:'REC_1', name:'Recovery', focus:'Core + mobility', emphasis:'recovery', priority:'Deliberately gentle after Legs A. Full rest is a valid option.', circuit:'mobility', cardio:{ label:'Comfortable incline walk or cycling', mins:'20-30' }, ex:[] },
  { dayId:'PUSH_B', name:'Push B', focus:'Upper chest growth', emphasis:'hypertrophy', priority:'Incline barbell first while you are fresh.', ex:[
    R('BB_INCLINE_BENCH',3,'8-12'), R('BB_FLAT_BENCH',2,'8-12'), R('DB_INCLINE_PRESS',3,'8-12'), R('DB_SHOULDER_PRESS',2,'8-12'),
    R('PEC_DECK',2,'12-15'), R('CABLE_LATERAL',3,'12-20'), R('CABLE_OH_TRI',3,'10-15'), R('ROPE_PRESSDOWN',2,'12-15'), R('CABLE_TRI_1A',2,'12-15') ]},
  { dayId:'PULL_B', name:'Pull B', focus:'Back and arm growth', emphasis:'hypertrophy', priority:'Lat width, upper back and fuller biceps. Keep back extensions controlled.', ex:[
    R('NG_PULLDOWN',3,'10-12'), R('CABLE_ROW_1A',3,'10-12'), R('SA_PULLDOWN',2,'12-15'), R('MC_REAR_FLY',3,'12-20'),
    R('MC_PREACHER',3,'10-12'), R('CABLE_HAMMER',2,'12-15'), R('EZ_CURL',2,'10-15'), R('BACK_EXT_45',2,'12-15') ]},
  { dayId:'LEGS_B', name:'Legs B', focus:'Glutes + hamstrings', emphasis:'hypertrophy', priority:'Posterior chain, glutes, hamstrings and complete leg development.', ex:[
    R('BB_RDL',3,'8-10'), R('BB_HIP_THRUST',3,'8-12'), R('LEVERAGE_SQUAT',3,'10-15'), R('HAM_CURL',3,'10-15'),
    R('HIP_ABDUCTOR',3,'12-20'), R('LEG_EXT',2,'12-15'), R('SEATED_CALF',3,'12-20') ]},
  { dayId:'REC_2', name:'Recovery', focus:'Sexterior Chain', emphasis:'recovery', priority:'Positional endurance, not a third leg day. Full rest is a valid option.', circuit:'endurance', cardio:{ label:'Comfortable walk, cycle or elliptical', mins:'25-35' }, ex:[] }
];
const DAY_IDS = V2.map(d => d.dayId);
const V1 = window.PPL_PROGRAM.days.map((d,i) => ({
  dayId: DAY_IDS[i], name:d.name, focus:d.focus, emphasis:d.emphasis, priority:d.priority, circuit:d.circuit, cardio:d.cardio,
  ex: d.exercises.map(e => R(window.EX_BY_NAME[e.name], e.sets, e.targetReps))
}));

/* Optional volume changes from the coach. Offered in the editor, never switched on by the app. */
const ADJUST = [
  { id:'rdelt2',  label:'Rear delts +2 sets per rotation', note:'One extra set of rear delt fly on each pull day.', apply:[['PULL_A','MC_REAR_FLY',1],['PULL_B','MC_REAR_FLY',1]] },
  { id:'calf4',   label:'Calf raises 3 to 4 sets', note:'One extra set on each leg day.', apply:[['LEGS_A','SEATED_CALF',1],['LEGS_B','SEATED_CALF',1]] },
  { id:'add2',    label:'Adductors +2 sets on Legs B', note:'Adds the hip adductor machine to Legs B.', apply:[['LEGS_B','HIP_ADDUCTOR',2,'12-15']] }
];

window.PROGRAMS = {
  ppl2: { id:'ppl2', kind:'cycle', title:'PPL-8 v2', short:'PPL-8', version:'v2', days:V2, blurb:'Eight-day rotation. Push B now leads with incline barbell, Pull A uses the plate-loaded row.' },
  ppl1: { id:'ppl1', kind:'cycle', title:'PPL-8 v1 (archived)', short:'PPL-8 v1', version:'v1', days:V1, blurb:'The original eight-day rotation, exactly as it was.' },
  foundation: { id:'foundation', kind:'blocks', title:'7-Month Foundation', short:'Foundation', version:'v1', blurb:'The original four-day block program.' }
};
window.DAY_IDS = DAY_IDS; window.LIFT_DAYS = [0,1,2,4,5,6]; window.VOLUME_ADJUST = ADJUST;
})();
