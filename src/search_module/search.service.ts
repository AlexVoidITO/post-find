import { Injectable, Logger, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import axios from 'axios';
import * as cheerio from 'cheerio';

export interface Post {
  id: string;
  text: string;
  date: Date;
  views: number;
  hashtags: string[];
  images: string[];
  videos: string[];
}

interface CachedData {
  posts: Post[];
  nextUrl: string | null;
}

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);
  private readonly MAX_CACHE_SIZE = 500;

  constructor(@Inject(CACHE_MANAGER) private cacheManager: Cache) {}


  async searchChannel(
    channel: string,
    keyword: string,
    maxPosts = 50,
    exactWord = false,
    fromDate?: Date,
    toDate?: Date,
    unique = false, 
  ): Promise<Post[]> {
    const requested = Math.min(maxPosts, this.MAX_CACHE_SIZE);
    const cacheKey = `search:${channel}:${requested}`;

    let cached = await this.cacheManager.get<CachedData>(cacheKey);
    if (!cached) {
      await this.checkChannelExists(channel);
      cached = { posts: [], nextUrl: null };
      this.logger.log(`Cache initialized for ${cacheKey}`);
    }

    if (cached.posts.length >= requested) {
      this.logger.log(`Cache hit for ${cacheKey}, applying filters`);
      let filtered = this.filterPosts(cached.posts, keyword, exactWord, fromDate, toDate);
      if (unique) {
        filtered = this.deduplicatePosts(filtered);
      }
      return filtered;
    }

    this.logger.log(
      `Cache has ${cached.posts.length}, need ${requested}, fetching more...`
    );

    let currentUrl = cached.nextUrl || `https://t.me/s/${channel}`;
    let hasMore = true;

    while (hasMore && cached.posts.length < requested) {
      try {
        const response = await axios.get(currentUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
          },
          timeout: 10000,
        });

        const $ = cheerio.load(response.data);
        const newPosts: Post[] = [];

        $('.tgme_widget_message').each((index, element) => {
          if (cached.posts.length >= requested) return false;
          const post = this.parsePostElement($, element);
          if (post) {
            newPosts.push(post);
            cached.posts.push(post);
          }
        });

        this.logger.log(`Added ${newPosts.length} new posts, total now ${cached.posts.length}`);

        const prevLink = $('link[rel="prev"]');
        if (prevLink.length) {
          const prevHref = prevLink.attr('href');
          if (prevHref) {
            currentUrl = prevHref.startsWith('http') ? prevHref : `https://t.me${prevHref}`;
            hasMore = true;
          } else {
            hasMore = false;
          }
        } else {
          hasMore = false;
        }

        cached.nextUrl = hasMore ? currentUrl : null;
        await this.cacheManager.set(cacheKey, cached);
        this.logger.log(`Cache updated with ${cached.posts.length} posts`);

        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        this.logger.error(`Error loading page ${currentUrl}: ${errorMessage}`);
        break;
      }
    }

    let filtered = this.filterPosts(cached.posts, keyword, exactWord, fromDate, toDate);
    if (unique) {
      filtered = this.deduplicatePosts(filtered);
    }
    this.logger.log(`Returning ${filtered.length} filtered posts`);
    return filtered;
  }

  
  async searchMultipleChannels(
    channels: string[],
    keyword: string,
    maxPostsPerChannel = 50,
    exactWord = false,
    unique = false,
    fromDate?: Date,
    toDate?: Date,
  ): Promise<{ [channel: string]: Post[] }> {
    const results = await Promise.all(
      channels.map(async (channel) => {
        const posts = await this.searchChannel(
          channel,
          keyword,
          maxPostsPerChannel,
          exactWord,
          fromDate,
          toDate,
          false, 
        );
        return { channel, posts };
      }),
    );

    const grouped: { [channel: string]: Post[] } = {};
    results.forEach(({ channel, posts }) => {
      grouped[channel] = posts;
    });

    if (!unique) {
      return grouped;
    }


    const seenTexts: string[] = [];
    for (const channel of channels) {
      const posts = grouped[channel] || [];
      const uniqueForChannel: Post[] = [];
      for (const post of posts) {
        let isDuplicate = false;
        for (const seenText of seenTexts) {
          if (this.areTextsSimilar(post.text, seenText)) {
            isDuplicate = true;
            break;
          }
        }
        if (!isDuplicate) {
          uniqueForChannel.push(post);
          seenTexts.push(post.text);
        }
      }
      grouped[channel] = uniqueForChannel;
    }

    return grouped;
  }


  async clearCache(): Promise<void> {
    await this.cacheManager.clear();
    this.logger.log('Cache cleared');
  }


  private filterPosts(
    posts: Post[],
    keyword: string,
    exactWord: boolean,
    fromDate?: Date,
    toDate?: Date,
  ): Post[] {
    const searchTerm = keyword.toLowerCase().trim();
    const isHashtag = searchTerm.startsWith('#');

    return posts.filter(post => {
      if (fromDate && post.date < fromDate) return false;
      if (toDate && post.date > toDate) return false;

      const textLower = post.text.toLowerCase();
      if (isHashtag) {
        return post.hashtags.includes(searchTerm);
      } else {
        if (exactWord) {
          const regex = new RegExp(`\\b${this.escapeRegExp(searchTerm)}\\b`, 'i');
          return regex.test(post.text);
        } else {
          return textLower.includes(searchTerm);
        }
      }
    });
  }


  private deduplicatePosts(posts: Post[]): Post[] {
    const seenTexts: string[] = [];
    const result: Post[] = [];
    for (const post of posts) {
      let isDuplicate = false;
      for (const seenText of seenTexts) {
        if (this.areTextsSimilar(post.text, seenText)) {
          isDuplicate = true;
          break;
        }
      }
      if (!isDuplicate) {
        result.push(post);
        seenTexts.push(post.text);
      }
    }
    return result;
  }


  private areTextsSimilar(text1: string, text2: string): boolean {
    const t1 = text1.trim().toLowerCase();
    const t2 = text2.trim().toLowerCase();

    if (t1 === t2) return true;

    const words1 = t1.split(/\s+/).filter(w => w.length > 0);
    const words2 = t2.split(/\s+/).filter(w => w.length > 0);

    if (words1.length === 0 && words2.length === 0) return true;

    const set1 = new Set(words1);
    const set2 = new Set(words2);
    const intersection = new Set([...set1].filter(w => set2.has(w)));
    const union = new Set([...set1, ...set2]);

    const similarity = intersection.size / union.size;
    return similarity >= 0.3;
  }


  private async checkChannelExists(channel: string): Promise<void> {
    const url = `https://t.me/s/${channel}`;
    try {
      const response = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        },
        timeout: 10000,
      });

      const $ = cheerio.load(response.data);

      const title = $('.tgme_channel_info_header_title span');
      if (title.length > 0) {
        this.logger.log(`Channel "${channel}" exists.`);
        return;
      }

      const bodyText = $('body').text();
      if (
        bodyText.includes('Channel not found') ||
        bodyText.includes('If you have Telegram, you can view and join') ||
        bodyText.includes('Please enter a channel username')
      ) {
        throw new Error(`Channel "${channel}" not found`);
      }

      const messages = $('.tgme_widget_message');
      if (messages.length > 0) {
        this.logger.log(`Channel "${channel}" seems to exist (contains messages).`);
        return;
      }

      throw new Error(`Channel "${channel}" does not exist or is inaccessible`);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        throw new Error(`Channel "${channel}" not found (404)`);
      }
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to verify channel "${channel}": ${message}`);
    }
  }


  private parsePostElement($: cheerio.CheerioAPI, element: any): Post | null {
    const postEl = $(element);
    const dataPost = postEl.attr('data-post');
    if (!dataPost) return null;

    const textEl = postEl.find('.tgme_widget_message_text');
    const text = textEl.length ? textEl.text().trim() : '';
    if (!text) return null;

    const timeEl = postEl.find('.tgme_widget_message_date time');
    const datetime = timeEl.attr('datetime');
    const date = datetime ? new Date(datetime) : new Date();

    const viewsEl = postEl.find('.tgme_widget_message_views');
    const viewsText = viewsEl.length ? viewsEl.text().trim() : '0';
    const views = parseInt(viewsText.replace(/[^0-9]/g, ''), 10) || 0;

    const hashtags = (text.match(/#\w+/g) || []).map(h => h.toLowerCase());

    const images: string[] = [];
    postEl.find('.tgme_widget_message_photo_wrap').each((i, el) => {
      const style = $(el).attr('style') || '';
      const matchStyle = style.match(/background-image:url\('([^']+)'\)/);
      if (matchStyle) images.push(matchStyle[1]);
    });
    postEl.find('.tgme_widget_message_photo img').each((i, el) => {
      const src = $(el).attr('src');
      if (src) images.push(src);
    });

    const videos: string[] = [];
    postEl.find('video').each((i, el) => {
      const videoEl = $(el);
      let src = videoEl.attr('src') || videoEl.attr('data-src');
      if (!src) {
        const sourceEl = videoEl.find('source');
        if (sourceEl.length) {
          src = sourceEl.attr('src') || sourceEl.attr('data-src');
        }
      }
      if (src) videos.push(src);
    });
    postEl.find('.tgme_widget_message_video_wrap a, .tgme_widget_message_video a, a.tgme_widget_message_video_player').each((i, el) => {
      const href = $(el).attr('href');
      if (href && href.match(/\.(mp4|webm|ogg|mov|avi|mkv)$/i)) {
        videos.push(href);
      }
    });

    const postId = dataPost.replace('/', '_');

    return { id: postId, text, date, views, hashtags, images, videos };
  }

  private escapeRegExp(string: string): string {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}