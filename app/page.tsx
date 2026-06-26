'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Scale,
  Utensils,
  Brain,
  Settings,
  Plus,
  Trash2,
  Save,
} from 'lucide-react';

type Food = {
  id: string;
  name: string;
  meal: string;
  cal: number;
  p: number;
  c: number;
  f: number;
  date: string;
  source?: string;
};

type Weight = {
  id: string;
  date: string;
  lbs: number;
};

type Goals = {
  cal: number;
  protein: number;
  carbs: number;
  fat: number;
  goalWeight: number;
  goalDate: string;
  currentWeight: number;
  activityCalories: number;
};

type SavedFood = {
  name: string;
  cal: number;
  p: number;
  c: number;
  f: number;
};

const today = () => new Date().toISOString().slice(0, 10);
const uid = () => Math.random().toString(36).slice(2, 10);

const defaults: Goals = {
  cal: 1700,
  protein: 160,
  carbs: 140,
  fat: 55,
  goalWeight: 175,
  goalDate: '2026-10-01',
  currentWeight: 210.6,
  activityCalories: 350,
};

const seedFoods: SavedFood[] = [
  { name: 'Chicken Lunch meal', cal: 600, p: 50, c: 45, f: 15 },
  { name: '4.4 oz cooked ground chicken', cal: 235, p: 36, c: 0, f: 10 },
  { name: '5 oz cooked white rice', cal: 185, p: 4, c: 40, f: 0 },
  { name: 'Avocado oil 1g', cal: 9, p: 0, c: 0, f: 1 },
];

function getLS<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;

  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function setLS(key: string, value: unknown) {
  if (typeof window !== 'undefined') {
    localStorage.setItem(key, JSON.stringify(value));
  }
}

function sum(items: Food[]) {
  return items.reduce(
    (a, x) => ({
      cal: a.cal + x.cal,
      p: a.p + x.p,
      c: a.c + x.c,
      f: a.f + x.f,
    }),
    { cal: 0, p: 0, c: 0, f: 0 }
  );
}

function daysBetween(a: string, b: string) {
  return Math.max(
    1,
    Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000)
  );
}

export default function App() {
  const [tab, setTab] = useState('today');
  const [foods, setFoods] = useState<Food[]>([]);
  const [weights, setWeights] = useState<Weight[]>([]);
  const [goals, setGoals] = useState<Goals>(defaults);
  const [saved, setSaved] = useState<SavedFood[]>(seedFoods);
  const [form, setForm] = useState({
    name: 'Chicken Lunch meal',
    meal: 'Lunch',
    cal: 600,
    p: 50,
    c: 45,
    f: 15,
  });
  const [barcode, setBarcode] = useState('');
  const [scanMsg, setScanMsg] = useState(
    'Camera scanner uses BarcodeDetector when supported; otherwise type the UPC.'
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setFoods(getLS<Food[]>('cc_foods', []));
    setWeights(getLS<Weight[]>('cc_weights', []));
    setGoals(getLS<Goals>('cc_goals', defaults));
    setSaved(getLS<SavedFood[]>('cc_saved', seedFoods));
  }, []);

  useEffect(() => setLS('cc_foods', foods), [foods]);
  useEffect(() => setLS('cc_weights', weights), [weights]);
  useEffect(() => setLS('cc_goals', goals), [goals]);
  useEffect(() => setLS('cc_saved', saved), [saved]);

  const todayFoods = foods.filter((f) => f.date === today());
  const totals = sum(todayFoods);
  const remaining = goals.cal - totals.cal;

  const latestWeight = weights.at(-1)?.lbs || goals.currentWeight;
  const daysToGoal = daysBetween(today(), goals.goalDate);
  const lbsToLose = Math.max(0, latestWeight - goals.goalWeight);
  const weeklyNeeded = lbsToLose / (daysToGoal / 7);
  const dailyDeficitNeeded = Math.round((lbsToLose * 3500) / daysToGoal);

  const projectedLossPerWeek = Math.max(
    0.1,
    ((goals.activityCalories + (2200 - goals.cal)) * 7) / 3500
  );

  const projectedGoalDate = new Date(
    Date.now() + (lbsToLose / projectedLossPerWeek) * 7 * 86400000
  )
    .toISOString()
    .slice(0, 10);

  function addFood(x = form) {
    setFoods([
      {
        id: uid(),
        date: today(),
        source: 'manual',
        ...x,
      },
      ...foods,
    ]);
  }

  function removeFood(id: string) {
    setFoods(foods.filter((f) => f.id !== id));
  }

  function saveMeal() {
    if (!form.name) return;

    setSaved([
      {
        name: form.name,
        cal: Number(form.cal),
        p: Number(form.p),
        c: Number(form.c),
        f: Number(form.f),
      },
      ...saved,
    ]);
  }

  async function lookupBarcode(code = barcode) {
    if (!code) {
      setScanMsg('Type or scan a barcode first.');
      return;
    }

    setScanMsg('Looking up barcode...');

    try {
      const response = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${code}.json`
      );
      const data = await response.json();

      if (!data.product) {
        setScanMsg('No product found. Add it manually.');
        return;
      }

      const n = data.product.nutriments || {};
      const name = data.product.product_name || 'Scanned food';

      const cal = Math.round(
        n['energy-kcal_serving'] || n['energy-kcal_100g'] || 0
      );
      const p = Math.round(n.proteins_serving || n.proteins_100g || 0);
      const c = Math.round(
        n.carbohydrates_serving || n.carbohydrates_100g || 0
      );
      const f = Math.round(n.fat_serving || n.fat_100g || 0);

      setForm({ name, meal: 'Snack', cal, p, c, f });
      setScanMsg(`Found ${name}. Review serving/macros then tap Add.`);
    } catch {
      setScanMsg('Lookup failed. Check connection or type the macros manually.');
    }
  }

  async function startScan() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      const BarcodeDetectorClass = (
        window as unknown as {
          BarcodeDetector?: new (options?: {
            formats?: string[];
          }) => {
            detect: (
              video: HTMLVideoElement
            ) => Promise<Array<{ rawValue: string }>>;
          };
        }
      ).BarcodeDetector;

      if (!BarcodeDetectorClass) {
        setScanMsg(
          'This browser does not support native barcode scanning. Type the barcode below.'
        );
        return;
      }

      setScanMsg('Camera started. Point your phone at a barcode.');

      const detector = new BarcodeDetectorClass({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'],
      });

      const timer = window.setInterval(async () => {
        if (!videoRef.current) return;

        const codes = await detector.detect(videoRef.current);

        if (codes[0]) {
          window.clearInterval(timer);
          const raw = codes[0].rawValue;
          setBarcode(raw);
          await lookupBarcode(raw);
          stream.getTracks().forEach((track) => track.stop());
        }
      }, 700);
    } catch {
      setScanMsg('Camera unavailable. Type the barcode manually.');
    }
  }

  const coach = useMemo(() => {
    const notes: string[] = [];

    if (remaining < 0) {
      notes.push(
        `You are ${Math.abs(
          remaining
        )} calories over target. Keep the rest of the day lean or call today maintenance-ish, not a failure.`
      );
    } else {
      notes.push(`${remaining} calories left today. Prioritize protein before snacks.`);
    }

    if (totals.p < goals.protein * 0.7) {
      notes.push(
        `Protein is low so far: ${totals.p}g of ${goals.protein}g. Chicken, lean beef, Greek yogurt, or a shake would help.`
      );
    }

    if (weeklyNeeded > 2) {
      notes.push(
        `To hit ${goals.goalWeight} by ${goals.goalDate}, you need about ${weeklyNeeded.toFixed(
          1
        )} lb/week. That is aggressive; protect protein and lifting if possible.`
      );
    } else {
      notes.push(
        `Your goal pace is about ${weeklyNeeded.toFixed(
          1
        )} lb/week, which is more manageable.`
      );
    }

    return notes;
  }, [remaining, totals, goals, weeklyNeeded]);

  return (
    <main className="mx-auto min-h-screen max-w-md p-4 pb-24">
      <header className="mb-4">
        <h1 className="text-3xl font-black">CutCoach</h1>
        <p className="text-sm text-slate-500">
          Macros, barcodes, projections, and a simple coach.
        </p>
      </header>

      <nav className="mb-4 grid grid-cols-5 gap-2">
        {[
          ['today', Utensils],
          ['scan', Camera],
          ['weight', Scale],
          ['coach', Brain],
          ['goals', Settings],
        ].map(([key, Icon]) => {
          const IconComponent = Icon as React.ElementType;

          return (
            <button
              key={key as string}
              type="button"
              onClick={() => setTab(key as string)}
              className={
                tab === key
                  ? 'rounded-xl bg-black p-3 text-white'
                  : 'rounded-xl border p-3'
              }
            >
              <IconComponent size={19} className="mx-auto" />
            </button>
          );
        })}
      </nav>

      {tab === 'today' && (
        <section className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Metric label="Calories" val={totals.cal} sub={`${remaining} left`} />
            <Metric
              label="Protein"
              val={`${totals.p}g`}
              sub={`${goals.protein}g goal`}
            />
            <Metric label="Carbs" val={`${totals.c}g`} sub={`${goals.carbs}g goal`} />
            <Metric label="Fat" val={`${totals.f}g`} sub={`${goals.fat}g goal`} />
          </div>

          <FoodForm
            form={form}
            setForm={setForm}
            addFood={addFood}
            saveMeal={saveMeal}
          />

          <div className="rounded-2xl border p-4">
            <h2 className="mb-2 font-bold">Saved meals</h2>
            <div className="grid gap-2">
              {saved.slice(0, 8).map((s, i) => (
                <button
                  type="button"
                  className="rounded-xl border p-3 text-left"
                  key={`${s.name}-${i}`}
                  onClick={() => setForm({ ...s, meal: 'Lunch' })}
                >
                  {s.name} · {s.cal} cal · {s.p}g protein
                </button>
              ))}
            </div>
          </div>

          <Log foods={todayFoods} remove={removeFood} />
        </section>
      )}

      {tab === 'scan' && (
        <section className="space-y-4">
          <div className="space-y-3 rounded-2xl border p-4">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="aspect-video w-full rounded-2xl bg-slate-200"
            />

            <button
              type="button"
              className="w-full rounded-xl bg-black p-3 text-white"
              onClick={startScan}
            >
              <Camera className="mr-2 inline" />
              Start camera scan
            </button>

            <input
              className="w-full rounded-xl border p-3"
              placeholder="Type UPC/barcode"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
            />

            <button
              type="button"
              className="w-full rounded-xl border p-3"
              onClick={() => lookupBarcode()}
            >
              Look up barcode
            </button>

            <p className="text-sm text-slate-500">{scanMsg}</p>
          </div>

          <FoodForm
            form={form}
            setForm={setForm}
            addFood={addFood}
            saveMeal={saveMeal}
          />
        </section>
      )}

      {tab === 'weight' && (
        <section className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Metric label="Latest" val={`${latestWeight} lb`} sub="logged/current" />
            <Metric
              label="Needed"
              val={`${weeklyNeeded.toFixed(1)} lb/wk`}
              sub={`${dailyDeficitNeeded} cal/day deficit`}
            />
            <Metric label="Projection" val={projectedGoalDate} sub="rough goal date" />
            <Metric label="Goal" val={`${goals.goalWeight} lb`} sub={goals.goalDate} />
          </div>

          <WeightLogger weights={weights} setWeights={setWeights} />

          <div className="rounded-2xl border p-4">
            <h2 className="mb-2 font-bold">Weight history</h2>

            {weights.length ? (
              weights
                .slice()
                .reverse()
                .map((w) => (
                  <div key={w.id} className="flex justify-between border-t py-2">
                    <span>{w.date}</span>
                    <b>{w.lbs} lb</b>
                  </div>
                ))
            ) : (
              <p className="text-slate-500">No weights logged yet.</p>
            )}
          </div>
        </section>
      )}

      {tab === 'coach' && (
        <section className="space-y-3">
          {coach.map((note, i) => (
            <div className="rounded-2xl border p-4" key={note}>
              <h2 className="font-bold">Coach note {i + 1}</h2>
              <p>{note}</p>
            </div>
          ))}

          <div className="rounded-2xl border p-4">
            <h2 className="font-bold">Tonight’s move</h2>
            <p>
              Build meals around protein first, then fill carbs/fats with what fits.
              The app is estimating only; adjust based on your scale trend.
            </p>
          </div>
        </section>
      )}

      {tab === 'goals' && (
        <section className="space-y-3 rounded-2xl border p-4">
          <Goal label="Calories" v={goals.cal} set={(v) => setGoals({ ...goals, cal: v })} />
          <Goal
            label="Protein"
            v={goals.protein}
            set={(v) => setGoals({ ...goals, protein: v })}
          />
          <Goal label="Carbs" v={goals.carbs} set={(v) => setGoals({ ...goals, carbs: v })} />
          <Goal label="Fat" v={goals.fat} set={(v) => setGoals({ ...goals, fat: v })} />
          <Goal
            label="Current weight"
            v={goals.currentWeight}
            set={(v) => setGoals({ ...goals, currentWeight: v })}
          />
          <Goal
            label="Goal weight"
            v={goals.goalWeight}
            set={(v) => setGoals({ ...goals, goalWeight: v })}
          />

          <label className="block font-semibold">
            Goal date
            <input
              className="mt-1 w-full rounded-xl border p-3"
              type="date"
              value={goals.goalDate}
              onChange={(e) => setGoals({ ...goals, goalDate: e.target.value })}
            />
          </label>
        </section>
      )}
    </main>
  );
}

function Metric({
  label,
  val,
  sub,
}: {
  label: string;
  val: React.ReactNode;
  sub: string;
}) {
  return (
    <div className="rounded-2xl border p-4">
      <div className="text-sm text-slate-500">{label}</div>
      <div className="text-2xl font-black">{val}</div>
      <div className="text-sm text-slate-500">{sub}</div>
    </div>
  );
}

function FoodForm({
  form,
  setForm,
  addFood,
  saveMeal,
}: {
  form: {
    name: string;
    meal: string;
    cal: number;
    p: number;
    c: number;
    f: number;
  };
  setForm: React.Dispatch<
    React.SetStateAction<{
      name: string;
      meal: string;
      cal: number;
      p: number;
      c: number;
      f: number;
    }>
  >;
  addFood: () => void;
  saveMeal: () => void;
}) {
  const update = (key: keyof typeof form, value: string) => {
    setForm({
      ...form,
      [key]: key === 'name' || key === 'meal' ? value : Number(value),
    });
  };

  return (
    <div className="space-y-3 rounded-2xl border p-4">
      <h2 className="font-bold">Add food</h2>

      <input
        className="w-full rounded-xl border p-3"
        value={form.name}
        onChange={(e) => update('name', e.target.value)}
      />

      <select
        className="w-full rounded-xl border p-3"
        value={form.meal}
        onChange={(e) => update('meal', e.target.value)}
      >
        {['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Drinks'].map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>

      <div className="grid grid-cols-2 gap-2">
        {[
          ['cal', 'Calories'],
          ['p', 'Protein'],
          ['c', 'Carbs'],
          ['f', 'Fat'],
        ].map(([key, label]) => (
          <label key={key} className="text-sm font-semibold">
            {label}
            <input
              className="mt-1 w-full rounded-xl border p-3"
              type="number"
              value={form[key as keyof typeof form]}
              onChange={(e) => update(key as keyof typeof form, e.target.value)}
            />
          </label>
        ))}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          className="flex-1 rounded-xl bg-black p-3 text-white"
          onClick={addFood}
        >
          <Plus className="inline" /> Add
        </button>

        <button type="button" className="rounded-xl border p-3" onClick={saveMeal}>
          <Save className="inline" /> Save
        </button>
      </div>
    </div>
  );
}

function Log({ foods, remove }: { foods: Food[]; remove: (id: string) => void }) {
  return (
    <div className="rounded-2xl border p-4">
      <h2 className="mb-2 font-bold">Today’s log</h2>

      {foods.length ? (
        foods.map((food) => (
          <div
            key={food.id}
            className="flex items-center justify-between gap-2 border-t py-2"
          >
            <div>
              <b>{food.name}</b>
              <p className="text-sm text-slate-500">
                {food.meal} · {food.cal} cal · P {food.p} C {food.c} F {food.f}
              </p>
            </div>

            <button
              type="button"
              onClick={() => remove(food.id)}
              className="rounded-xl border p-2"
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))
      ) : (
        <p className="text-slate-500">No foods logged yet.</p>
      )}
    </div>
  );
}

function WeightLogger({
  weights,
  setWeights,
}: {
  weights: Weight[];
  setWeights: React.Dispatch<React.SetStateAction<Weight[]>>;
}) {
  const [weightInput, setWeightInput] = useState('');

  const logWeight = () => {
    const value = Number(weightInput);

    if (!value) return;

    setWeights([...weights, { id: uid(), date: today(), lbs: value }]);
    setWeightInput('');
  };

  return (
    <div className="flex gap-2 rounded-2xl border p-4">
      <input
        className="w-full rounded-xl border p-3"
        type="number"
        step="0.1"
        placeholder="Weight"
        value={weightInput}
        onChange={(e) => setWeightInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') logWeight();
        }}
      />

      <button type="button" className="rounded-xl bg-black p-3 text-white" onClick={logWeight}>
        Log
      </button>
    </div>
  );
}

function Goal({
  label,
  v,
  set,
}: {
  label: string;
  v: number;
  set: (value: number) => void;
}) {
  return (
    <label className="block font-semibold">
      {label}
      <input
        className="mt-1 w-full rounded-xl border p-3"
        type="number"
        value={v}
        onChange={(e) => set(Number(e.target.value))}
      />
    </label>
  );
}