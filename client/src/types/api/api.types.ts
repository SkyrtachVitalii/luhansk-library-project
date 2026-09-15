import { IPost } from './post.types';

export interface PostsResponse {
  data: IPost[];
  currentPage: number;
  numberOfPages: number;
  totalPosts: number;
}
