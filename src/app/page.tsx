'use client';

import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Header } from '@/components/home/Header';
import { Footer } from '@/components/home/Footer';
import { ProjectCard } from '@/components/home/ProjectCard';
import { EmptyState } from '@/components/home/EmptyState';
import { LoadingState } from '@/components/home/LoadingState';
import { ErrorAlert } from '@/components/home/ErrorAlert';
import type { RootState, Dispatch } from '@/lib/rematch';

export default function HomePage() {
  const dispatch = useDispatch<Dispatch>();
  const projects = useSelector((state: RootState) => state.project.items);
  const error = useSelector((state: RootState) => state.project.error);
  const loading = useSelector((state: RootState) => state.loading.models.project);

  useEffect(() => {
    dispatch.project.fetchProjects();
  }, [dispatch]);

  return (
    <main className="min-h-screen-[var(--gradient-hero)] p-[3rem_1.5rem]">
      <div className="max-w-[1200px] mx-auto">
        <Header />
        {error && <ErrorAlert error={error} />}
        <section className="animate-fade-in-delay-1">
          <h2 className="text-xl mb-6 text-[var(--text-primary)] m-0">
            我的项目 ({projects.length})
          </h2>
          {loading ? (
            <LoadingState />
          ) : projects.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-6">
              {projects.map(project => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          )}
        </section>
        <Footer />
      </div>
    </main>
  );
}
