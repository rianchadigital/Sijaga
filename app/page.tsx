import initialEmployees from '@/lib/initial-employees.json';
import WorkspaceApp from '@/components/WorkspaceApp';
import { Employee } from '@/lib/types';

export default function HomePage() {
  return <WorkspaceApp initialEmployees={initialEmployees as Employee[]} />;
}
