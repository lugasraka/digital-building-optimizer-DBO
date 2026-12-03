import { create } from "zustand";

import {
  deleteProject,
  loadProjects,
  saveProject,
  type SavedProject,
} from "@/lib/project";

interface ProjectsState {
  projects: SavedProject[];
  refresh: () => void;
  save: (project: SavedProject) => void;
  remove: (id: string) => void;
}

export const useProjects = create<ProjectsState>()((set) => ({
  projects: [],
  refresh: () => set({ projects: loadProjects() }),
  save: (project) => set({ projects: saveProject(project) }),
  remove: (id) => set({ projects: deleteProject(id) }),
}));
