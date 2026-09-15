export class CreatePostDto {
  title!: string;
  content!: string;
  category!: string;
  author!: string;
  tags?: string[];
}
