import { featurePage } from '@/landing/components/feature/featurePage';
import { ErrorsPage } from './errorsPage';

const page = featurePage('errors', ErrorsPage);

export const revalidate = 86400;
export const generateMetadata = page.generateMetadata;
export default page.Page;
