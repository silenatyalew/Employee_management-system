import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";

const swipePower = (offset, velocity) =>
  Math.abs(offset) * velocity;

export default function SwipeCardDeck({ cards }) {
  const [order, setOrder] = useState(cards.map((_, i) => i));
  const [exitDir, setExitDir] = useState(0);

  const active = order[0];

  const swipe = (dir) => {
    setExitDir(dir);
    setOrder((prev) => [...prev.slice(1), prev[0]]);
  };

  const handleDragEnd = (_, info) => {
    const power = swipePower(info.offset.x, info.velocity.x);
    if (power > 9000 || Math.abs(info.offset.x) > 120) {
      swipe(info.offset.x > 0 ? 1 : -1);
    }
  };

  return (
    <div className="relative w-full max-w-md mx-auto h-72 select-none">
      <AnimatePresence mode="popLayout">
        {order.slice(0, 4).map((idx, i) => {
          const card = cards[idx];
          const isTop = i === 0;
          return (
            <motion.div
              key={card.title + idx}
              className="absolute inset-0 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-6 flex flex-col justify-between"
              style={{
                zIndex: 10 - i,
                transformOrigin: "center center",
              }}
              initial={{ scale: 1 - i * 0.05, y: i * 12, rotate: (i - 1.5) * 2 }}
              animate={{
                scale: 1 - i * 0.05,
                y: i * 12,
                rotate: (i - 1.5) * 2,
                opacity: 1,
              }}
              exit={{
                x: exitDir > 0 ? 400 : -400,
                opacity: 0,
                rotate: exitDir > 0 ? 18 : -18,
                transition: { duration: 0.35 },
              }}
              drag={isTop ? "x" : false}
              dragConstraints={{ left: 0, right: 0 }}
              onDragEnd={isTop ? handleDragEnd : undefined}
              whileDrag={isTop ? { scale: 1.05, cursor: "grabbing" } : {}}
              transition={{ type: "spring", stiffness: 260, damping: 24 }}
            >
              <div>
                <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center mb-4">
                  <card.icon className="text-blue-600 dark:text-blue-400" size={24} />
                </div>
                <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                  {card.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {card.text}
                </p>
              </div>
              <div className="text-xs text-slate-400 dark:text-slate-500">
                Swipe to explore
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>

      <div className="absolute -bottom-12 left-0 right-0 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => swipe(-1)}
          aria-label="Previous card"
          className="p-2 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow hover:bg-slate-100 dark:hover:bg-slate-700 transition"
        >
          <ChevronLeft size={18} />
        </button>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {active + 1} / {cards.length}
        </span>
        <button
          type="button"
          onClick={() => swipe(1)}
          aria-label="Next card"
          className="p-2 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow hover:bg-slate-100 dark:hover:bg-slate-700 transition"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}