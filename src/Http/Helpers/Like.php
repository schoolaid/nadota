<?php

namespace SchoolAid\Nadota\Http\Helpers;

/**
 * "Column contains the term" with LIKE, the term taken literally: "%" and "_" in it match
 * themselves instead of acting as wildcards.
 *
 * The escape character is "!" and is declared with ESCAPE, because SQLite has no default
 * escape character and a backslash would depend on MySQL's NO_BACKSLASH_ESCAPES mode.
 */
class Like
{
    public const ESCAPE = '!';

    /**
     * The term with "!", "%" and "_" escaped and wrapped in "%…%".
     */
    public static function pattern(string $term): string
    {
        $escaped = str_replace(
            [self::ESCAPE, '%', '_'],
            [self::ESCAPE . self::ESCAPE, self::ESCAPE . '%', self::ESCAPE . '_'],
            $term
        );

        return "%{$escaped}%";
    }

    /**
     * Add "{column} LIKE %term% ESCAPE '!'" to an Eloquent or query builder.
     *
     * @param \Illuminate\Database\Eloquent\Builder|\Illuminate\Database\Query\Builder $query
     */
    public static function where($query, string $column, string $term, string $boolean = 'and')
    {
        $base = method_exists($query, 'getGrammar') ? $query : $query->getQuery();
        $wrapped = $base->getGrammar()->wrap($column);

        return $query->whereRaw(
            "{$wrapped} like ? escape '" . self::ESCAPE . "'",
            [self::pattern($term)],
            $boolean
        );
    }

    public static function orWhere($query, string $column, string $term)
    {
        return static::where($query, $column, $term, 'or');
    }
}
