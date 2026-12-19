
import { useState } from "react";
import { HelpCircle, Search, BookOpen, ShieldCheck, Users } from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";

const helpItems = [
  {
    question: "How do I create a project?",
    answer: "Open Projects from the Sidebar and select the Create Project button. Enter the project details and save."
  },
  {
    question: "How do I manage employees?",
    answer: "Open Employees to view and manage your company employees. You can add employees and manage their information."
  },
  {
    question: "How do I assign tasks?",
    answer: "Open Tasks, create a new task, select a project, assign an employee, and set the priority and due date."
  },
  {
    question: "How do I change my account password?",
    answer: "Open Settings and look for the account or password settings to update your password."
  },
  {
    question: "How do I manage my subscription?",
    answer: "Open Subscriptions to view your current plan and available subscription options."
  }
];

export default function HelpCenter() {
  const [search, setSearch] = useState("");
  const [openIndex, setOpenIndex] = useState(null);

  const filteredItems = helpItems.filter((item) =>
    item.question.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">

        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Help Center
          </h1>
          <p className="text-slate-500 mt-1">
            Find answers and learn how to use your Employee SaaS system.
          </p>
        </div>

        <div className="bg-blue-600 rounded-2xl p-8 text-white">
          <HelpCircle size={40} className="mb-4" />
          <h2 className="text-2xl font-bold">How can we help you?</h2>
          <p className="mt-2 text-blue-100">
            Search for answers to your questions.
          </p>

          <div className="mt-6 flex items-center bg-white rounded-lg px-4 py-3">
            <Search className="text-slate-400" size={20} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search help topics..."
              className="w-full ml-3 text-slate-800 outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <BookOpen className="text-blue-600 mb-3" size={28} />
            <h3 className="font-semibold text-slate-800">Getting Started</h3>
            <p className="text-sm text-slate-500 mt-2">
              Learn the basic system features.
            </p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <Users className="text-blue-600 mb-3" size={28} />
            <h3 className="font-semibold text-slate-800">Employee Management</h3>
            <p className="text-sm text-slate-500 mt-2">
              Learn how to manage your team.
            </p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <ShieldCheck className="text-blue-600 mb-3" size={28} />
            <h3 className="font-semibold text-slate-800">Account & Security</h3>
            <p className="text-sm text-slate-500 mt-2">
              Get help with account access.
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h2 className="text-lg font-bold text-slate-800 mb-5">
            Frequently Asked Questions
          </h2>

          <div className="space-y-3">
            {filteredItems.map((item, index) => (
              <div
                key={item.question}
                className="border border-slate-200 rounded-lg"
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenIndex(openIndex === index ? null : index)
                  }
                  className="w-full flex justify-between items-center text-left p-4 font-medium text-slate-700"
                >
                  {item.question}
                  <span>{openIndex === index ? "−" : "+"}</span>
                </button>

                {openIndex === index && (
                  <p className="px-4 pb-4 text-sm text-slate-500">
                    {item.answer}
                  </p>
                )}
              </div>
            ))}

            {filteredItems.length === 0 && (
              <p className="text-slate-500 text-sm">
                No help topics found.
              </p>
            )}
          </div>
        </div>

      </div>
    </DashboardLayout>
  );
}
