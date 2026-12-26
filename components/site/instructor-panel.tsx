import { AVIJIT_PHOTO, JAYONTA_PHOTO, JOY_PHOTO, SHUVO_PHOTO, SOURAV_PHOTO } from "@/lib/instructor-data";

const INSTRUCTORS = [
  { name: "Jayonta Biswas", subtitle: "Student, University of Chittagong", photo: JAYONTA_PHOTO },
  { name: "Avijit Chakraborty", subtitle: "Student, Raozan college", photo: AVIJIT_PHOTO },
  { name: "Joy Saha", subtitle: "Student, University of Chittagong", photo: JOY_PHOTO },
  { name: "Sourav Chy", subtitle: "Student, City college", photo: SOURAV_PHOTO },
  { name: "Shuvo Baidya", subtitle: "Student, University of Chittagong", photo: SHUVO_PHOTO },
];

export function InstructorCards() {
  return (
    <div className="mx-auto grid max-w-7xl gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {INSTRUCTORS.map((instructor) => (
        <article
          key={instructor.name}
          className="overflow-hidden rounded-3xl bg-[#050B1E] p-4 pb-6 shadow-lift ring-1 ring-white/10"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={instructor.photo}
            alt={instructor.name}
            width={640}
            height={813}
            loading="lazy"
            className="aspect-[640/813] w-full rounded-2xl object-cover ring-1 ring-white/15"
          />
          <h3 className="mt-5 text-2xl font-bold text-white">{instructor.name}</h3>
          <p className="mt-1 text-sm text-slate-300">{instructor.subtitle}</p>
        </article>
      ))}
    </div>
  );
}

export function InstructorPanel() {
  return (
    <section className="section bg-brand-soft" aria-label="Instructor Panel">
      <div className="container">
        <div className="mb-10 text-center">
          <p className="text-sm font-semibold text-brand-light">Teacher Panel</p>
          <h2 className="mt-1 text-2xl font-bold text-ink md:text-3xl">আমাদের Instructor Panel</h2>
          <p className="mx-auto mt-3 max-w-xl text-ink-muted">
            যাদের কাছ থেকে শিখবে — JayoVerse-এর instructor-দের সঙ্গে পরিচিত হও।
          </p>
        </div>
        <InstructorCards />
      </div>
    </section>
  );
}
